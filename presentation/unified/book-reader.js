/* 东墙实木大书架 · 藏书目录与实体双页纸书阅读器（完全离线、不打开 iPad）。
 * 提供 3 层共 23 册藏书元数据（供 scene.js 绘制高清书脊与封面），以及翻页双页纸书阅读界面。 */
(() => {
  'use strict';
  const { t: uiText, locales, forLocale, scriptCommand, mathText } = window.ClassroomI18n;
  const separator = () => uiText('common.listSeparator');

  const TIER_LABELS = window.ClassroomI18n.table(() => [
    uiText('books.tier1'),
    uiText('books.tier2'),
    uiText('books.tier3')
  ]);

  const SHELF_CATALOG = window.ClassroomI18n.books;

  const CODE_SCRIPTS = window.ClassroomI18n.table(() => [
    { title: 'zero_calculator.py', tool: 'zero-calculator', path: 'research/starters/zero_calculator.py', summary: uiText('books.scriptZero'), cmd: scriptCommand('python3 research/starters/zero_calculator.py --first 1 --last 100 --dps 15') },
    { title: 'zero_spacing.py', tool: 'spacing-stats', path: 'research/starters/zero_spacing.py', summary: uiText('books.scriptSpacing'), cmd: scriptCommand('python3 research/starters/zero_spacing.py --first 1 --last 100 --bins 15') },
    { title: 'zeta_value.py', tool: 'zeta-viewer', path: 'research/starters/zeta_value.py', summary: uiText('books.scriptZeta'), cmd: scriptCommand('python3 research/starters/zeta_value.py --sigma 0.5 --t 14.134725') },
    { title: 'explore_prime_waves.py', tool: 'prime-zero-workbench', path: 'research/starters/explore_prime_waves.py', summary: uiText('books.scriptWaves'), cmd: scriptCommand('python3 research/starters/explore_prime_waves.py --max-x 100 --ks 0,20,50 --out-dir explore-prime-waves-out') },
    { title: 'explore_critical_strip_map.py', tool: 'zeta-viewer', path: 'research/starters/explore_critical_strip_map.py', summary: uiText('books.scriptMap'), cmd: scriptCommand('python3 research/starters/explore_critical_strip_map.py --out-dir strip-map-out') }
  ]);

  const READER_GUIDE_NOTES = window.ClassroomI18n.table(() => ({
    'book:du-sautoy-music-of-the-primes': uiText('books.noteMusic'),
    'book:derbyshire-prime-obsession': uiText('books.noteObsession'),
    'book:mazur-stein-primes-rh': uiText('books.notePrimes'),
    'book:edwards-riemanns-zeta': uiText('books.noteEdwards'),
    'book:titchmarsh-zeta': uiText('books.noteTitchmarsh'),
    'lit:riemann-1859-wilkins': uiText('books.noteOriginal'),
    'lit:bombieri-clay-2000': uiText('books.noteClay'),
    'lit:conrey-ams-2003': uiText('books.noteNotices'),
    'ref:lean-joint-statement': uiText('books.noteLean'),
    'ref:lmfdb-zeros': uiText('books.noteLMFDB'),
    'ref:dlmf-zeros': uiText('books.noteDLMF')
  }));

  const el = (tag, cls, text, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== null && text !== undefined) n.textContent = tag === 'p' || tag === 'li' ? mathText(text) : String(text);
    if (parent) parent.append(n);
    return n;
  };
  const btn = (text, parent, fn, cls) => {
    const b = el('button', cls || 'br-btn', text, parent);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const fmtDate = d => d ? String(d).slice(0, 10) : '—';
  function pickPrimaryEvidence(list) {
    const order = ['external-check', 'formal-proof', 'project-run', 'preprint', 'author-declaration'];
    for (const k of order) if ((list || []).includes(k)) return k;
    return (list && list[0]) || null;
  }
  function checkLabels(claim) {
    const who = { author: uiText('books.authorCheck'), project: uiText('books.projectCheck'), external: uiText('books.externalCheck') };
    const status = claim.projectExecution === 'not-run' ? uiText('books.notRun') : claim.projectExecution;
    return [who[claim.checkedBy] || claim.checkedBy, status];
  }
  function catalogAll(catalog) {
    if (!catalog) return [];
    return [...(catalog.references || []), ...(catalog.deliverables || [])];
  }
  function findCatalogItem(catalog, id) {
    return catalogAll(catalog).find(x => x.id === id) || null;
  }
  function buildAiPromptForArchive(a, archives) {
    const ev = (a.evidenceStatus || []).map(k => archives.EVIDENCE_LABELS[k] || k).join(separator()) || uiText('books.unknown');
    const sources = (a.sourceIds || []).map(sid => archives.source(sid)).filter(Boolean)
      .map(s => uiText('books.sourceEntry', s.title, s.author, s.date, s.url)).join('\n');
    return [
      uiText('books.prompt', a.title),
      '',
      uiText('books.promptClaim', a.statement),
      uiText('books.promptScope', a.scope),
      uiText('books.promptEvidence', ev),
      sources ? uiText('books.promptSources', sources) : '',
      '',
      uiText('books.promptQuestion')
    ].filter(Boolean).join('\n');
  }
  function paginateText(rawText) {
    const cleaned = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!cleaned) return [];
    const blocks = cleaned.split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
    // Both editions use one page per second-level heading. The introductory
    // paragraph stays with the first section even when the translation is longer.
    const pages = [[]];
    let section = 0;
    for (const block of blocks) {
      if (/^##\s/.test(block) && section++ > 0) pages.push([]);
      pages.at(-1).push(block);
    }
    return pages;
  }
  function findEntry(id) {
    return SHELF_CATALOG.find(e => e.id === id) || SHELF_CATALOG[0];
  }

  function createBookReader(container, ctx) {
    let currentId = null;
    let pageIdx = 0;
    let pages = [];
    let chapterStops = [];
    let openFlag = false;
    const isNarrow = () => (typeof window !== 'undefined' ? window.innerWidth < 860 : false);

    function copy(text, okMsg) {
      if (ctx.copy) return ctx.copy(text, okMsg);
      try { navigator.clipboard?.writeText?.(text); } catch {}
      ctx.notify && ctx.notify(okMsg || uiText('books.copied'));
    }

    function buildPages(entry) {
      const { archives, data, catalog } = ctx;
      const out = [];
      const stops = [];
      function addChapter(key, page) {
        const id = key.slice('books.'.length);
        stops.push({ id, label: uiText(key), page, aliases: locales.map(lang => forLocale(lang, key)) });
      }

      // 1. Archive hardcover book
      if (entry.id.startsWith('archive:') && archives && archives.archive(entry.id)) {
        const a = archives.archive(entry.id);
        const primaryEv = pickPrimaryEvidence(a.evidenceStatus);
        addChapter('books.titlePage', 0);
        out.push({
          kicker: TIER_LABELS[entry.tier] || uiText('books.archive'),
          title: entry.shortTitle,
          isFront: true,
          render(body) {
            const top = el('div', 'br-badges', null, body);
            el('span', 'br-badge', fmtDate(a.date), top);
            if (primaryEv) el('span', 'br-badge is-ev', archives.EVIDENCE_LABELS[primaryEv] || primaryEv, top);
            el('h2', 'br-title', a.title, body);
            el('blockquote', 'br-epigraph', mathText(a.statement), body);
            const scopeBox = el('div', 'br-callout', null, body);
            el('b', '', uiText('books.scope'), scopeBox);
            el('span', '', mathText(a.scope), scopeBox);
            const acts = el('div', 'br-actions', null, body);
            if (a.storyboardId && ctx.onOpenCinema) {
              btn(uiText('books.watch'), acts, () => ctx.onOpenCinema(a.id), 'br-btn is-primary');
            }
            if (a.tools && a.tools.length && ctx.onOpenLab) {
              btn(uiText('books.agentUpdates'), acts, () => ctx.onOpenLab('feed'), 'br-btn is-accent');
            }
            btn(uiText('books.copyCitation'), acts, () => copy(archives.citation(a.id), uiText('books.copiedCitation')), 'br-btn');
            btn(uiText('books.copyPrompt'), acts, () => copy(buildAiPromptForArchive(a, archives), uiText('books.copiedPrompt')), 'br-btn');
            const srcWrap = el('div', 'br-src-list', null, body);
            for (const sid of a.sourceIds || []) {
              const s = archives.source(sid); if (!s) continue;
              const row = el('a', 'br-src-link', `${s.title} · ${s.author} ↗`, srcWrap);
              row.href = s.url; row.target = '_blank'; row.rel = 'noopener noreferrer';
            }
          }
        });

        const itp = a.interpretations || {};
        if (Array.isArray(itp.threeMinute) && itp.threeMinute.length) {
          addChapter('books.shortRead', out.length);
          out.push({
            kicker: uiText('books.quickRead'),
            title: entry.shortTitle,
            render(body) {
              el('h3', 'br-h3', uiText('books.keyIdeas'), body);
              el('p', 'br-lead-quote', itp.oneLine || a.oneLine, body);
              const ol = el('ol', 'br-ol', null, body);
              itp.threeMinute.forEach(p => el('li', '', p, ol));
            }
          });
        }

        if (Array.isArray(itp.closeReading) && itp.closeReading.length) {
          addChapter('books.closeRead', out.length);
          const chunk = 2;
          for (let i = 0; i < itp.closeReading.length; i += chunk) {
            const slice = itp.closeReading.slice(i, i + chunk);
            out.push({
              kicker: uiText('books.closeReadNumber') + (i + 1) + '–' + Math.min(itp.closeReading.length, i + chunk),
              title: entry.shortTitle,
              render(body) {
                el('h3', 'br-h3', i === 0 ? uiText('books.closeReadSources') : uiText('books.closeReadMore'), body);
                for (const cr of slice) {
                  const info = archives.refInfo(cr.ref);
                  const card = el('article', 'br-note-card', null, body);
                  const srcLabel = (info.source ? info.source.title : uiText('books.source')) + (info.anchorLabel ? ' · ' + info.anchorLabel : '');
                  if (info.source) {
                    const link = el('a', 'br-ref-link', srcLabel + ' ↗', card);
                    link.href = info.source.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
                  } else {
                    el('div', 'br-ref-link', srcLabel, card);
                  }
                  if (cr.notFullyRead) el('span', 'br-badge is-warn', uiText('books.abstractOnly'), card);
                  el('p', 'br-para', cr.plain, card);
                  const meta = el('p', 'br-meta', null, card);
                  el('span', '', uiText('books.terms') + ((cr.terms || []).join(separator()) || '—') + uiText('books.prerequisite') + cr.prereq, meta);
                }
              }
            });
          }
        }

        if (itp.structure) {
          addChapter('books.checks', out.length);
          out.push({
            kicker: uiText('books.checkRecord'),
            title: entry.shortTitle,
            render(body) {
              const st = itp.structure;
              el('h3', 'br-h3', uiText('books.structure'), body);
              el('p', 'br-label', uiText('books.premise'), body);
              const ul1 = el('ul', 'br-list', null, body);
              (st.premises || []).forEach(p => el('li', '', p, ul1));
              el('p', 'br-label', uiText('books.keySteps'), body);
              const ol = el('ol', 'br-ol', null, body);
              (st.steps || []).forEach(s => {
                const li = el('li', '', s.text + ' ', ol);
                el('span', 'br-badge ' + (s.verified ? 'is-ok' : 'is-warn'), s.verified ? uiText('books.verified') : uiText('books.unverified'), li);
              });
              el('p', 'br-label', uiText('books.conclusion'), body);
              el('p', 'br-para', st.conclusion || '', body);
              if (Array.isArray(a.checks) && a.checks.length) {
                el('p', 'br-label', uiText('books.record'), body);
                const ulc = el('ul', 'br-list', null, body);
                a.checks.forEach(c => el('li', '', uiText('books.checkEntry', c.who, fmtDate(c.date), c.what, archives.CHECK_LABELS[c.status] || c.status), ulc));
              }
            }
          });
        }
        return { pages: out, stops };
      }

      // 2. Python starter scripts handbook
      if (entry.id === 'book:python-starters') {
        addChapter('books.contents', 0);
        out.push({
          kicker: uiText('books.codeGuide'),
          title: uiText('books.python'),
          isFront: true,
          render(body) {
            el('div', 'br-badges', null, body).append(el('span', 'br-badge is-ok', uiText('books.countScripts')), el('span', 'br-badge', uiText('books.offlineRepro')));
            el('h2', 'br-title', uiText('books.pythonTitle'), body);
            el('p', 'br-para', uiText('books.codeIntro'), body);
            el('p', 'br-para', uiText('books.codeInstructions'), body);
            const ol = el('ol', 'br-ol', null, body);
            CODE_SCRIPTS.forEach(s => el('li', '', `${s.title} — ${s.summary}`, ol));
            const acts = el('div', 'br-actions', null, body);
            if (ctx.onOpenLab) btn(uiText('books.agentDashboard'), acts, () => ctx.onOpenLab('feed'), 'br-btn is-primary');
          }
        });
        for (let i = 0; i < CODE_SCRIPTS.length; i += 2) {
          const slice = CODE_SCRIPTS.slice(i, i + 2);
          stops.push({ id: 'scripts-' + (i + 1), label: `${i + 1}–${i + slice.length}`, page: out.length });
          out.push({
            kicker: uiText('books.scriptRange', i + 1, i + slice.length),
            title: uiText('books.python'),
            render(body) {
              for (const s of slice) {
                const card = el('article', 'br-note-card', null, body);
                el('h4', 'br-subhead', s.title, card);
                el('p', 'br-meta', s.path, card);
                el('p', 'br-para', s.summary, card);
                el('pre', 'br-code', s.cmd, card);
                const acts = el('div', 'br-actions', null, card);
                btn(uiText('books.copyCommand'), acts, () => copy(s.cmd, uiText('books.copiedCommand') + s.title), 'br-btn is-accent');
                if (ctx.onOpenLab) btn(uiText('books.dashboard'), acts, () => ctx.onOpenLab('feed'), 'br-btn');
              }
            }
          });
        }
        return { pages: out, stops };
      }

      // 2b. Open questions & 2026+ outlook book
      if (entry.id === 'book:open-questions') {
        addChapter('books.openQuestions', 0);
        out.push({
          kicker: uiText('books.beyond'),
          title: uiText('books.outlook'),
          isFront: true,
          render(body) {
            el('div', 'br-badges', null, body).append(el('span', 'br-badge', uiText('books.after2026')), el('span', 'br-badge is-ok', uiText('books.frontiers')));
            el('h2', 'br-title', uiText('books.outlook'), body);
            const topics = [
              [uiText('books.grhTitle'), uiText('books.grhText')],
              [uiText('books.langlandsTitle'), uiText('books.langlandsText')],
              [uiText('books.gueTitle'), uiText('books.gueText')]
            ];
            for (const [heading, text] of topics) {
              const card = el('article', 'br-note-card', null, body);
              el('h4', 'br-subhead', heading, card);
              el('p', 'br-para', text, card);
            }
          }
        });
        addChapter('books.proof', 1);
        out.push({
          kicker: uiText('books.limits'),
          title: uiText('books.outlook'),
          render(body) {
            el('h3', 'br-h3', uiText('books.whyNotProof'), body);
            el('p', 'br-para', uiText('books.numerical'), body);
            el('div', 'br-callout', uiText('books.finite'), body);
            el('p', 'br-para', uiText('books.tryWaves'), body);
            const acts = el('div', 'br-actions', null, body);
            if (ctx.onOpenLab) {
              btn(uiText('books.agentDashboard'), acts, () => ctx.onOpenLab('feed'), 'br-btn is-primary');
            }
          }
        });
        return { pages: out, stops };
      }

      // 3. Claims & Sources registry book
      if (entry.id === 'book:claims-registry' && archives) {
        const claimsList = archives.claims || [];
        addChapter('books.claimScope', 0);
        out.push({
          kicker: uiText('books.claimRegister'),
          title: uiText('books.claimBook'),
          isFront: true,
          render(body) {
            el('h2', 'br-title', uiText('books.claimBook'), body);
            el('div', 'br-callout', uiText('books.artistic'), body);
            claimsList.slice(0, 4).forEach(c => {
              const card = el('article', 'br-note-card', null, body);
              el('b', 'br-ref-link', c.id, card);
              el('p', 'br-para', c.statement, card);
              el('p', 'br-meta', uiText('books.checkScope', ...checkLabels(c), c.scope), card);
            });
          }
        });
        if (claimsList.length > 4) {
          out.push({
            kicker: uiText('books.claimMore'),
            title: uiText('books.claimBook'),
            render(body) {
              el('h3', 'br-h3', uiText('books.moreClaims'), body);
              claimsList.slice(4).forEach(c => {
                const card = el('article', 'br-note-card', null, body);
                el('b', 'br-ref-link', c.id, card);
                el('p', 'br-para', c.statement, card);
                el('p', 'br-meta', uiText('books.checkStatus', ...checkLabels(c)), card);
              });
            }
          });
        }
        addChapter('books.sources', out.length);
        const srcs = archives.sources || [];
        for (let i = 0; i < srcs.length; i += 6) {
          const slice = srcs.slice(i, i + 6);
          out.push({
            kicker: uiText('books.sourceRange', i + 1, i + slice.length),
            title: uiText('books.claimBook'),
            render(body) {
              el('h3', 'br-h3', i === 0 ? uiText('books.sourceCount', srcs.length) : uiText('books.sourceMore'), body);
              slice.forEach(s => {
                const card = el('article', 'br-note-card', null, body);
                const a = el('a', 'br-ref-link', s.title + ' ↗', card);
                a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
                el('p', 'br-meta', `${s.author} · ${fmtDate(s.date)} · ${(s.evidenceStatus || []).map(x => archives.EVIDENCE_LABELS[x] || x).join(separator())}`, card);
              });
            }
          });
        }
        return { pages: out, stops };
      }

      // 4. Offline full-text guide / knowledge doc OR external classic book/paper/ref
      const item = findCatalogItem(catalog, entry.id);
      const resId = item?.content?.resourceId;
      const docText = resId && data?.resources?.[resId]?.text ? data.resources[resId].text : '';
      const url = item?.url || item?.content?.url || '';
      const authors = (item?.meta && Array.isArray(item.meta.authors) && item.meta.authors.join(separator())) || entry.authorHint || '';
      const citation = [authors, item?.title || entry.shortTitle, url].filter(Boolean).join('. ');

      addChapter('books.titlePage', 0);
      out.push({
        kicker: TIER_LABELS[entry.tier] || uiText('books.shelf'),
        title: entry.shortTitle,
        isFront: true,
        render(body) {
          const badges = el('div', 'br-badges', null, body);
          if (item?.kind) el('span', 'br-badge', item.kind === 'guide' ? uiText('books.beginner') : item.kind === 'knowledge' ? uiText('books.topic') : item.kind === 'book' ? uiText('books.recommended') : uiText('books.references'), badges);
          if (item?.meta?.level && archives?.LEVEL_LABELS?.[item.meta.level]) el('span', 'br-badge is-ev', archives.LEVEL_LABELS[item.meta.level], badges);
          if (docText) el('span', 'br-badge is-ok', uiText('books.offline'), badges);
          el('h2', 'br-title', item?.title || entry.shortTitle, body);
          if (item?.subtitle) el('p', 'br-lead-quote', item.subtitle, body);
          if (authors) el('p', 'br-meta', uiText('books.author') + authors, body);
          if (item?.summary) el('p', 'br-para', item.summary, body);
          const acts = el('div', 'br-actions', null, body);
          if (url) {
            const a = el('a', 'br-btn is-primary', uiText('books.openOriginal'), acts);
            a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          }
          if (entry.id === 'ref:dlmf-zeros') {
            const mp = findCatalogItem(catalog, 'ref:mpmath-zeros');
            const mpUrl = mp?.url || mp?.content?.url;
            if (mpUrl) {
              const a2 = el('a', 'br-btn is-accent', uiText('books.mpmath'), acts);
              a2.href = mpUrl; a2.target = '_blank'; a2.rel = 'noopener noreferrer';
            }
          }
          btn(uiText('books.copyCitation'), acts, () => copy(citation, uiText('books.copiedCitation')), 'br-btn');
          if (item?.meta?.prerequisite) {
            const box = el('div', 'br-callout', null, body);
            el('b', '', uiText('books.background'), box);
            el('span', '', item.meta.prerequisite, box);
          }
        }
      });

      if (docText) {
        const chunks = paginateText(docText);
        addChapter('books.body', out.length);
        chunks.forEach((blocks, idx) => {
          out.push({
            kicker: uiText('books.part', idx + 1, chunks.length),
            title: entry.shortTitle,
            render(body) {
              body.classList.add('br-guide');
              ctx.renderMarkdown(blocks.join('\n\n'), body, 'br-' + idx + '-h-');
            }
          });
        });
      } else {
        addChapter('books.readingNotes', out.length);
        out.push({
          kicker: uiText('books.companion'),
          title: entry.shortTitle,
          render(body) {
            el('h3', 'br-h3', uiText('books.whyHere'), body);
            el('p', 'br-para', READER_GUIDE_NOTES[entry.id] || item?.summary || uiText('books.external'), body);
            if (item?.meta?.howToUse) {
              const box = el('div', 'br-callout', null, body);
              el('b', '', uiText('books.howToRead'), box);
              el('span', '', item.meta.howToUse, box);
            }
            const sameTier = SHELF_CATALOG.filter(e => e.tier === entry.tier && e.id !== entry.id).slice(0, 4);
            if (sameTier.length) {
              el('p', 'br-label', uiText('books.onShelf'), body);
              const row = el('div', 'br-actions', null, body);
              sameTier.forEach(s => btn(s.shortTitle + ' ›', row, () => open(s.id), 'br-btn'));
            }
          }
        });
      }
      return { pages: out, stops };
    }

    function spreadStart() { return isNarrow() ? pageIdx : pageIdx - (pageIdx % 2); }
    function render() {
      if (!openFlag) return;
      const entry = findEntry(currentId);
      const narrow = isNarrow();
      const total = pages.length;
      // Keep the requested page (and its chapter) even on the right of a double spread.
      pageIdx = Math.max(0, Math.min(total - 1, pageIdx));
      const start = spreadStart();
      const chapter = chapterStops.findLast(stop => stop.page <= pageIdx);

      container.replaceChildren();
      const shell = el('div', 'br-shell', null, container);

      // Top quick chapter bookmark tabs
      if (chapterStops.length > 1) {
        const tabs = el('div', 'br-chapter-tabs', null, shell);
        chapterStops.forEach(stop => {
          const active = chapter === stop;
          const b = btn(stop.label, tabs, () => { pageIdx = stop.page; render(); ctx.onStateChange?.(); }, 'br-tab-pill');
          b.setAttribute('aria-pressed', String(active));
        });
      }

      // Hardcover double-page spread
      const cover = el('div', 'br-cover', null, shell);
      cover.style.setProperty('--br-cover-bg', entry.color || '#1d4e3f');
      cover.style.setProperty('--br-cover-accent', entry.accent || '#f0ca82');
      el('span', 'br-ribbon', null, cover).setAttribute('aria-hidden', 'true');
      const spread = el('div', 'br-spread' + (narrow ? ' is-single' : ''), null, cover);

      const renderPage = (idx, side) => {
        const page = el('article', 'br-page is-' + side, null, spread);
        const pgData = pages[idx];
        if (!pgData) {
          page.classList.add('is-blank');
          el('div', 'br-blank-mark', '✦', page);
          return;
        }
        const head = el('header', 'br-page-head', null, page);
        el('span', '', pgData.title, head);
        el('span', '', pgData.kicker, head);
        const body = el('div', 'br-page-body', null, page);
        pgData.render(body);
        const foot = el('footer', 'br-page-foot', null, page);
        el('span', '', `— ${idx + 1} / ${total} —`, foot);
      };

      if (narrow) {
        renderPage(pageIdx, 'single');
      } else {
        renderPage(start, 'left');
        el('div', 'br-gutter', null, spread).setAttribute('aria-hidden', 'true');
        renderPage(start + 1, 'right');
      }

      // Bottom bookmark navigation bar
      const footer = el('div', 'br-footer', null, shell);
      const canPrev = start > 0;
      const canNext = start + (narrow ? 1 : 2) < total;
      const prevBtn = btn(uiText('books.prev'), footer, prevPage, 'br-foot-btn');
      prevBtn.disabled = !canPrev;
      const rangeLabel = narrow ? uiText('books.singlePage', pageIdx + 1, total) : uiText('books.spread', start + 1, start + 1 < total ? '–' + (start + 2) : '', total);
      el('span', 'br-foot-count', rangeLabel, footer);
      const nextBtn = btn(uiText('books.next'), footer, nextPage, 'br-foot-btn');
      nextBtn.disabled = !canNext;
      el('span', 'br-foot-sep', null, footer).setAttribute('aria-hidden', 'true');
      btn(uiText('books.prevBook'), footer, () => stepBook(-1), 'br-foot-btn');
      btn(uiText('books.nextBook'), footer, () => stepBook(1), 'br-foot-btn');
      btn(ctx.closeLabel?.() || uiText('books.close'), footer, close, 'br-foot-btn is-primary');
    }

    function open(bookId, opts = {}) {
      const entry = findEntry(bookId);
      currentId = entry.id;
      const built = buildPages(entry);
      pages = built.pages;
      chapterStops = built.stops;
      pageIdx = 0;
      if (opts && typeof opts.chapter === 'string' && opts.chapter.trim()) {
        const q = opts.chapter.trim().toLowerCase();
        const hit = chapterStops.find(s => s.id.toLowerCase() === q) ||
          chapterStops.find(s => (s.aliases || [s.label]).some(label => label.toLowerCase().includes(q)));
        if (hit) pageIdx = Math.max(0, Math.min(pages.length - 1, hit.page));
      } else if (opts && Number.isInteger(opts.page) && opts.page >= 1) {
        pageIdx = Math.max(0, Math.min(pages.length - 1, opts.page - 1));
      }
      openFlag = true;
      render();
      ctx.onStateChange && ctx.onStateChange();
      return currentId;
    }
    function goToPage(page1Indexed) {
      if (!openFlag) return false;
      const p = Number(page1Indexed);
      if (!Number.isFinite(p)) return false;
      pageIdx = Math.max(0, Math.min(pages.length - 1, Math.round(p) - 1));
      render();
      ctx.onStateChange && ctx.onStateChange();
      return true;
    }
    function getState() {
      if (!openFlag || !currentId) return { open: false, bookId: null, title: null, page: 0, totalPages: 0, chapters: [] };
      const entry = findEntry(currentId);
      return {
        open: true,
        bookId: currentId,
        title: entry.shortTitle || entry.coverTitle || currentId,
        page: pageIdx + 1,
        totalPages: pages.length,
        chapterId: chapterStops.findLast(s => s.page <= pageIdx)?.id || null,
        chapters: chapterStops.map(s => ({ id: s.id, label: s.label, page: s.page + 1 }))
      };
    }
    function refreshLanguage() {
      if (!openFlag) return;
      const positions = [...container.querySelectorAll('.br-page-body')].map(el =>
        el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight));
      const built = buildPages(findEntry(currentId));
      pages = built.pages;
      chapterStops = built.stops;
      render();
      container.querySelectorAll('.br-page-body').forEach((el, i) => {
        el.scrollTop = (positions[i] || 0) * Math.max(0, el.scrollHeight - el.clientHeight);
      });
    }
    function close() {
      openFlag = false;
      currentId = null;
      container.replaceChildren();
      ctx.onClose && ctx.onClose();
      ctx.onStateChange && ctx.onStateChange();
    }
    function nextPage() {
      if (!openFlag) return;
      const step = isNarrow() ? 1 : 2;
      if (spreadStart() + step < pages.length) { pageIdx = spreadStart() + step; render(); ctx.onStateChange && ctx.onStateChange(); }
    }
    function prevPage() {
      if (!openFlag) return;
      const step = isNarrow() ? 1 : 2;
      if (spreadStart() > 0) { pageIdx = spreadStart() - step; render(); ctx.onStateChange && ctx.onStateChange(); }
    }
    function stepBook(delta) {
      const curIdx = SHELF_CATALOG.findIndex(e => e.id === currentId);
      const nextIdx = ((curIdx + delta) % SHELF_CATALOG.length + SHELF_CATALOG.length) % SHELF_CATALOG.length;
      const nextEntry = SHELF_CATALOG[nextIdx];
      open(nextEntry.id);
      ctx.onBookChange && ctx.onBookChange(nextEntry.id);
    }

    return { open, close, refreshLanguage, nextPage, prevPage, goToPage, getState, stepBook, render, isOpen: () => openFlag, getCurrentBookId: () => currentId };
  }

  const api = Object.freeze({ TIER_LABELS, SHELF_CATALOG, CODE_SCRIPTS, READER_GUIDE_NOTES, findCatalogItem, createBookReader });
  if (typeof window !== 'undefined') window.BookReader = api;
  if (typeof globalThis !== 'undefined') globalThis.BookReader = api;
})();
