/* Combine explicitly selected notebook records. The Agent text, Markdown
 * and JSON are rendered from one projection. No raw dossier, embedded file
 * or omitted annotation follows a short preview into the exported material. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const goals = () => new Map([
    ['review', [uiText('building.packetReview'), uiText('building.packetAskReview')]],
    ['follow', [uiText('building.packetFollow'), uiText('building.packetAskFollow')]],
    ['study', [uiText('building.packetStudy'), uiText('building.packetAskStudy')]],
    ['read', [uiText('building.packetRead'), uiText('building.packetAskRead')]]
  ]);
  function typeName(type) {
    switch (type) {
      case 'route': return uiText('building.routes');
      case 'reading': return uiText('building.typeReading');
      case 'lead': return uiText('building.typeLead');
      case 'comparison': return uiText('building.typeComparison');
      case 'plan': return uiText('building.typePlan');
      case 'result': return uiText('building.typeResult');
      case 'response': return uiText('building.typeResponse');
      case 'note': return uiText('building.typeNote');
      case 'brief': return uiText('building.typeBrief');
      case 'chart': return uiText('building.typeSample');
      case 'archive': return uiText('building.typeArchive');
      default: return uiText('building.typeOther');
    }
  }
  const join = values => values.filter(value => value !== undefined && value !== null && value !== '').join(' · ');
  function project(entries, { goal = 'review', question = '', comments = false, concise = false } = {}) {
    const [label, task] = goals().get(goal);
    const refs = [], seen = new Map();
    function register({ id, title, url, version, date, author }) {
      if (!id && !url && !title) return null;
      const ref = { id, title, author, date, version, url }, key = JSON.stringify(ref);
      if (!seen.has(key)) {
        refs.push(ref);
        seen.set(key, refs.length);
      }
      return seen.get(key);
    }
    const records = entries.map(entry => {
      const { type, title, createdAt, archiveId, archiveVersion, params, source } = entry;
      const data = entry.data;
      const references = Array.isArray(data?.references) ? data.references.filter(Boolean) : [];
      const sourceNumbers = references.map(register).filter(Boolean);
      if (!sourceNumbers.length && /^https?:\/\//i.test(source || '')) sourceNumbers.push(register({ url: source }));
      const summary = type === 'brief' ? data?.text ?? entry.summary : entry.summary;
      // A reader's assessment of a reply is private under the same switch
      // as the annotation field. It must not become part of a source quote.
      const reviewed = type === 'response' && data?.reviewed;
      const annotation = [reviewed && entry.note, entry.annotation].filter(Boolean).join('\n');
      const observation = type === 'plan' && data?.observation?.summary;
      return {
        type, title, createdAt, source, archiveId, archiveVersion, params,
        ...(data?.authors?.length ? { authors: data.authors } : {}),
        ...(entry.evidenceStatus?.length ? { evidenceStatus: entry.evidenceStatus } : {}),
        ...(sourceNumbers.length ? { sourceNumbers } : {}),
        ...(!concise && summary ? { summary } : {}),
        ...(!concise && !reviewed && entry.note ? { note: entry.note } : {}),
        ...(!concise && observation ? { observation } : {}),
        ...(!concise && comments && annotation ? { annotation } : {})
      };
    });
    const title = uiText('building.packetTitle', label, records.length);
    return { title, task, question: question.trim(), records, references: refs };
  }
  // Only code-supplied examples follow the interface language. Keep one
  // packet identity so that the projector can retain questions by slide.
  function example(build) {
    const i18n = window.ClassroomI18n;
    let language = i18n.locale, edition = build();
    if (!edition) return null;
    function current() {
      if (language !== i18n.locale) {
        edition = build();
        language = i18n.locale;
      }
      return edition;
    }
    return {
      get title() { return current().title; },
      get question() { return current().question; },
      get task() { return current().task; },
      get records() { return current().records; },
      get references() { return current().references; }
    };
  }
  const quote = input => String(input).split(/\r\n?|\n|\u2028|\u2029/).map(line => '> ' + line).join('\n');
  function textFor(packet) {
    const parts = [packet.task, packet.question, uiText('building.packetRole')].filter(Boolean);
    for (const [index, row] of packet.records.entries()) {
      const ref = row.sourceNumbers?.map(i => '[' + i + ']').join(' ');
      const lines = [row.title];
      if (row.createdAt) lines.push(join([uiText('building.packetWhen'), row.createdAt]));
      if (row.source || ref) lines.push(join([uiText('building.packetOrigin'), row.source, ref]));
      if (row.authors) lines.push(join([uiText('building.packetAuthors'), ...row.authors]));
      if (row.archiveId) lines.push(join([uiText('building.packetArchive'), row.archiveId, row.archiveVersion]));
      if (row.evidenceStatus) lines.push(...row.evidenceStatus);
      if (row.params) lines.push(join([uiText('building.promptParams'), JSON.stringify(row.params)]));
      if (row.summary) lines.push(row.summary);
      if (row.observation) lines.push(join([uiText('building.packetObserved'), row.observation]));
      if (row.note) lines.push(join([uiText('building.packetNote'), row.note]));
      if (row.annotation) lines.push(join([uiText('building.comment'), row.annotation]));
      parts.push(uiText('building.packetRecord', index + 1, typeName(row.type)) + '\n' + quote(lines.join('\n')));
    }
    if (packet.references.length) {
      const refs = packet.references.map(({ id, title, author, date, version, url }, i) =>
        '[' + (i + 1) + '] ' + join([id, title, author, date, version, url]));
      parts.push(uiText('building.packetRefs') + '\n' + quote(refs.join('\n')));
    }
    parts.push(uiText('building.promptLimits'), uiText('building.promptAnswer'));
    return parts.join('\n\n');
  }
  function markdown(packet) {
    const text = textFor(packet);
    // Keep arbitrary pasted markup inert inside one literal transcript.
    const longest = Math.max(0, ...Array.from(text.matchAll(/`{3,}/g), match => match[0].length));
    const fence = '`'.repeat(Math.max(3, longest + 1));
    return ['# ' + packet.title, '', fence + 'text', text, fence, ''].join('\n');
  }
  function create(ctx, switchTo) {
    const { el, button, field, details, dossier, refresh, date } = ctx;
    const selected = new Set();
    const guest = window.ClassroomGuest.create(ctx);
    const choices = { goal: 'review', question: '', comments: false, concise: false };
    function rows() {
      const lookup = new Map(dossier.list().map(entry => [entry.id, entry]));
      for (const id of selected) if (!lookup.has(id)) selected.delete(id);
      return [...selected].map(id => lookup.get(id));
    }
    const tab = () => uiText('building.packet') + ' · ' + rows().length;
    function choose(parent, entry) {
      const label = el(parent, 'label', 'bu-pick');
      const input = el(label, 'input');
      input.type = 'checkbox';
      input.id = 'material-' + entry.id;
      input.checked = selected.has(entry.id);
      input.setAttribute('aria-label', uiText('building.packetLabel', entry.title));
      el(label, 'span', '', input.checked ? uiText('building.packetChosen') : uiText('building.packetPick'));
      input.addEventListener('change', () => {
        if (input.checked) selected.add(entry.id);
        else selected.delete(entry.id);
        refresh();
      });
    }
    function file(parent) {
      button(parent, uiText('building.folderAdd'), () => switchTo('folders', {
        items: rows(), question: choices.question
      }), 'bu-subtle').id = 'materialFile';
    }
    function jump(parent) {
      if (!rows().length) return;
      const row = el(parent, 'div', 'bu-line bu-packet-strip');
      el(row, 'span', 'bu-meta', uiText('building.packetChosenAll', selected.size)).setAttribute('role', 'status');
      button(row, uiText('building.packetBuild', selected.size), () => switchTo('materials'), 'bu-subtle').id = 'materialBuild';
      file(row);
    }
    function present() {
      const entries = rows();
      if (entries.length) ctx.project(project(entries, choices));
      else ctx.project(example(() => project(ctx.examples(), { goal: 'read' })));
    }
    function render(parent) {
      guest.render(parent);
      const entries = rows();
      if (!entries.length) {
        el(parent, 'p', 'bu-lead', uiText('building.packetEmpty'));
        button(parent, uiText('building.packetSelect'), () => switchTo('entries'), 'bu-primary');
        const demo = el(parent, 'section', 'bu-card is-tinted');
        el(demo, 'p', 'bu-label', uiText('building.projection'));
        el(demo, 'p', '', uiText('building.projectHint'));
        button(demo, '▶   ' + uiText('building.projectDemo'), present).id = 'materialDemo';
        return;
      }
      const projection = el(parent, 'div', 'bu-line bu-packet-strip');
      el(projection, 'b', '', uiText('building.projection'));
      button(projection, '▶   ' + uiText('building.projectStart'), present, 'bu-primary').id = 'materialPresent';
      file(projection);
      el(projection, 'small', 'bu-meta', uiText('building.projectHandoutHint'));
      const list = el(parent, 'section', 'bu-materials');
      for (const [index, entry] of entries.entries()) {
        const row = el(list, 'div', 'bu-reading-row');
        const heading = el(row, 'div', 'bu-material-title');
        el(heading, 'small', 'bu-meta', join([typeName(entry.type), date(entry.createdAt)]));
        el(heading, 'h4', '', uiText('building.shelfItem', index + 1, entry.title));
        if (index) {
          const up = button(row, '↑', () => {
            const ids = [...selected];
            [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
            selected.clear();
            for (const id of ids) selected.add(id);
            refresh();
          }, 'bu-subtle');
          up.id = 'materialUp-' + entry.id;
          up.title = uiText('building.packetMove', entry.title);
          up.setAttribute('aria-label', up.title);
        }
        const remove = button(row, '×', () => { selected.delete(entry.id); refresh(); }, 'bu-subtle');
        remove.id = 'materialRemove-' + entry.id;
        remove.title = uiText('building.packetRemove', entry.title);
        remove.setAttribute('aria-label', remove.title);
      }
      button(parent, uiText('building.packetEdit'), () => switchTo('entries'), 'bu-subtle');
      ctx.dropdown(parent, uiText('building.packetPurpose'), 'materialGoal',
        [...goals()].map(([k, [name]]) => [k, name]), choices.goal, value => { choices.goal = value; draw(); });
      const prompt = field(parent, 'materialQuestion', uiText('building.packetQuestion'), choices.question, 2000,
        value => { choices.question = value; draw(); }, 3);
      if (dossier.getQuestion()) button(parent, uiText('building.packetUseQuestion'), () => {
        prompt.value = choices.question = dossier.getQuestion();
        draw();
      }, 'bu-subtle');
      function choice(key, title) {
        const wrap = el(parent, 'label', 'bu-pick bu-material-option');
        const check = el(wrap, 'input');
        check.type = 'checkbox';
        check.id = 'material-' + key;
        check.checked = choices[key];
        check.addEventListener('change', () => { choices[key] = check.checked; draw(); });
        el(wrap, 'span', '', title);
        return check;
      }
      choice('concise', uiText('building.packetCondense'));
      const comments = choice('comments', uiText('building.packetComment'));
      el(parent, 'p', 'bu-note', uiText('building.packetPrivacy'));
      const count = el(parent, 'p', 'bu-meta');
      const preview = details(parent, uiText('building.packetPreview'), 'materialPreview');
      const output = el(preview, 'pre');
      output.id = 'materialText';
      const issue = el(parent, 'p', 'bu-error', uiText('building.packetLimit'));
      let packet;
      const box = el(parent, 'div', 'bu-actions');
      button(box, uiText('building.packetToEdit'), () => {
        ctx.openBrief({ type: 'brief', title: packet.title, data: { text: output.textContent } });
      }, 'bu-primary').id = 'materialDraft';
      button(box, uiText('building.packetText'), () =>
        ctx.download('reading-notes.md', markdown(packet), 'text/markdown;charset=utf-8')).id = 'materialMarkdown';
      button(box, uiText('building.packetData'), () =>
        ctx.download('reading-notes.json', JSON.stringify(packet, null, 2) + '\n', 'application/json')).id = 'materialJson';
      el(parent, 'p', 'bu-meta', uiText('building.packetExport'));
      function draw() {
        if (choices.concise) comments.checked = choices.comments = false;
        comments.disabled = choices.concise;
        packet = project(entries, choices);
        const text = textFor(packet);
        output.textContent = text;
        count.textContent = uiText('building.packetOverview', entries.length, packet.references.length, text.length);
        issue.hidden = text.length <= 16000;
      }
      draw();
    }
    return {
      tab, rows, choose, jump, render, present, guest,
      projectReel() { if (!guest.onScreen() || !guest.present()) present(); },
      size: () => guest.onScreen() ? guest.count() : rows().length
    };
  }
  window.ClassroomMaterials = Object.freeze({ create, project, example, textFor, markdown, typeName });
})();
