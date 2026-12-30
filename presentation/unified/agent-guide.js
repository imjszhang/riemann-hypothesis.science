/* One non-modal hint. Only its visible sentence goes to the clipboard. */
(() => {
  'use strict';

  function buildingPrompts(b, uiText) {
    if (!b || b.floor < 2) return [];
    const scope = uiText('building.tipSample'), next = uiText('building.tipNext');
    switch (b.station || b.floor) {
      case 2: return [uiText('building.tipWatch'), uiText('building.tipRadar'), uiText('building.tipInbox')];
      case 'watch': return b.claim
        ? [uiText('building.tipCitation', b.citation), uiText('building.tipSupport', b.claim), uiText('building.tipCheck')]
        : [uiText('building.tipWatch'), uiText('building.tipProof'), uiText('building.tipUpdate')];
      case 'radar': return [uiText('building.tipReport'), uiText('building.tipFailed'), uiText('building.tipRadar')];
      case 'inbox': return [b.view === 'papers' ? uiText('building.paperInquiry') : uiText('building.tipHypothesis'), uiText('building.tipInbox'), uiText('building.tipReference')];
      case 'history': return [b.view === 'digest' ? uiText('building.tipDigest') : uiText('building.tipBaseline'), uiText('building.tipDiff'), uiText('building.tipUpdate')];
      case 3: return [uiText('building.tipLab'), scope, uiText('building.tipRun')];
      case 'waves': {
        const { k, reference } = b.waves;
        return [uiText('building.tipK', k), k === reference ? scope : uiText('building.tipKCompare', k, reference), uiText('building.tipStep')];
      }
      case 'zeros': return [uiText('building.tipZero', b.pair.index), uiText('building.tipScale'), scope];
      case 'experiments': return b.view === 'terrain'
        ? [uiText('building.terrainAsk'), uiText('building.terrainCheck'), scope]
        : [uiText('building.tipDesign'), uiText('building.tipPrecision'), uiText('building.tipRun')];
      case 'replicate': return [uiText('building.tipFiles'), uiText('building.tipBytes'), uiText('building.tipRun')];
      case 4: return [uiText('building.tipSeminar'), uiText('building.tipLimits'), uiText('building.tipReading')];
      case 'compare': return [uiText('building.tipCompare'), uiText('building.tipVerification'), uiText('building.tipReference')];
      case 'brief': return b.view === 'connect'
        ? [uiText('building.tipConnect'), uiText('building.tipEcho'), uiText('building.tipPrivate')]
        : [uiText('building.tipQuestion'), uiText('building.tipReply'), next];
      case 'journal': return [uiText('building.tipNotes'), uiText('building.tipReference'), next];
      case 'library': return [uiText('building.tipRead', b.volumeIndex), uiText('building.tipReading'), uiText('building.tipGuide')];
      default: return [];
    }
  }
  function prompts(view, state, uiText) {
    const { book, cinema, ipad, focusedBoard } = state;
    switch (view) {
      case 'building': return buildingPrompts(state.building, uiText);
      case 'board': {
        const n = focusedBoard?.slot;
        return n ? [uiText('agent.board', n), uiText('agent.example', n), uiText('agent.source', n)] : [];
      }
      case 'shelf':
        return [uiText('agent.shelf'), uiText('agent.manuscript'), uiText('agent.reading')];
      case 'book':
        return [uiText('agent.page', book.page), uiText('agent.pageExample', book.page), uiText('agent.pageQuiz', book.page)];
      case 'film':
        return [uiText('agent.shot', cinema.shot), uiText('agent.shotLink', cinema.shot), uiText('agent.shotVisual', cinema.shot)];
      case 'ipad':
        if (ipad.view === 'archive' || ipad.view === 'catalog') {
          return [uiText('agent.check'), uiText('agent.card'), uiText('agent.next')];
        }
        return [ipad.boardCardCount ? uiText('agent.review') : uiText('agent.firstCard'),
          ipad.view === 'feed' ? uiText('agent.lab') : uiText('agent.compare'), uiText('agent.next')];
      case 'room':
        return [uiText('agent.intro'), uiText('agent.tour'), uiText('agent.startFilm'), uiText('agent.firstBook'),
          uiText('agent.lab'), uiText('agent.language'), uiText('agent.notes')];
      default:
        return [];
    }
  }

  async function writeClipboard(value, root = document.body) {
    if (!value) return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch { /* Some browsers deny clipboard access to a local file. */ }
    const previous = document.activeElement;
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = value;
    field.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    root.append(field);
    try {
      field.select();
      return document.execCommand?.('copy') === true;
    } catch { return false; }
    finally {
      field.remove();
      previous?.focus({ preventScroll: true });
    }
  }

  function create({ getState, pulse }) {
    const { t: uiText } = window.ClassroomI18n;
    const group = document.createElement('div');
    group.id = 'agentOrb';
    group.setAttribute('role', 'group');
    group.className = 'ag-launch';
    group.hidden = true;
    group.innerHTML = `
      <button class="ag-ball" type="button">
        <span class="ag-gem" aria-hidden="true"></span>
        <span class="ag-next"></span>
      </button>
      <button class="ag-bubble" type="button">
        <q class="ag-text"></q>
        <span class="ag-meta">
          <span class="ag-cta">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <g class="ag-icon-copy"><rect x="7" y="7" width="10" height="11" rx="2"/><path d="M13 4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v7q0 2 2 2"/></g>
              <path class="ag-icon-done" d="M3 10l5 5 9-10"/>
            </svg>
            <span class="ag-action"></span>
          </span>
          <span class="ag-arrow" aria-hidden="true">→</span>
          <span class="ag-step"></span>
        </span>
      </button>`;
    const ball = group.querySelector('.ag-ball');
    const nextTip = group.querySelector('.ag-next');
    const bubble = group.querySelector('.ag-bubble');
    const text = group.querySelector('.ag-text');
    const action = group.querySelector('.ag-action');
    const step = group.querySelector('.ag-step');
    const status = document.createElement('span');
    status.className = 'ag-status';
    status.setAttribute('role', 'status');
    document.body.append(group, status);
    const mounts = {
      room: document.body,
      building: document.getElementById('buildingGuide'),
      board: document.getElementById('boardFocusBar'),
      shelf: document.getElementById('shelfFocusBar'),
      book: document.getElementById('bookReader'),
      film: document.querySelector('#cinemaControlBar .cm-ctrl-row')
    };
    let view = '', context = '', items = [], index = 0;
    let rotation, feedback, sequence = 0, hovering = false, pressed = false;
    let lastFilm, lastShot;

    function keyboardFocused() {
      return ball.matches(':focus-visible') || bubble.matches(':focus-visible');
    }

    function schedule() {
      clearTimeout(rotation);
      if (!view || !items.length || document.hidden) return;
      rotation = setTimeout(() => {
        if (!hovering && !pressed && !keyboardFocused() && !group.classList.contains('is-manual')) {
          advance();
        } else schedule();
      }, 8000);
    }

    function advance() {
      index = (index + 1) % items.length;
      showHint();
    }

    function resetFeedback() {
      ++sequence;
      clearTimeout(feedback);
      if (group.classList.contains('is-manual')) {
        const selection = window.getSelection();
        if (text.contains(selection?.anchorNode)) selection.removeAllRanges();
      }
      group.classList.remove('is-copied', 'is-manual');
      status.textContent = '';
      action.textContent = uiText('agent.copy');
      step.textContent = uiText('agent.send');
    }

    function showHint() {
      resetFeedback();
      text.textContent = items[index] || '';
      nextTip.textContent = uiText('agent.nextTip');
      bubble.setAttribute('aria-label', text.textContent + ' · ' + action.textContent + ' · ' + step.textContent);
      schedule();
    }

    function refresh() {
      if (!view) return;
      const state = getState();
      const { book, cinema, ipad, focusedBoard, language } = state;
      const room = state.building;
      const key = view === 'building'
        ? [view, language, room?.floor, room?.station, room?.view, room?.claim, room?.citation, room?.volumeIndex, room?.waves?.k, room?.waves?.reference, room?.pair?.index].join('|')
        : [view, language, focusedBoard?.slot, book.bookId, book.page, cinema.filmId, cinema.shot,
          ipad.view, Boolean(ipad.boardCardCount)].join('|');
      if (key === context) return;
      const nextShot = view === 'film' && lastFilm === cinema.filmId && lastShot !== cinema.shot;
      context = key;
      lastFilm = cinema.filmId;
      lastShot = cinema.shot;
      items = prompts(view, state, uiText);
      index = nextShot && items.length ? (index + 1) % items.length : 0;
      group.hidden = !items.length || (view === 'room' && !position);
      showHint();
    }

    function mount() {
      const parent = mounts[view] || document.body;
      if (group.parentNode !== parent) parent.append(group);
    }

    function setView(next) {
      if (view !== next) {
        clearTimeout(rotation);
        resetFeedback();
        view = next;
        context = position = '';
        lastFilm = lastShot = null;
        hovering = pressed = false;
        group.dataset.view = view;
        group.hidden = true;
        group.classList.remove('is-docked', 'is-left');
        mount();
      }
      refresh();
    }

    // The iPad recreates its header when new cards arrive.
    function attach(header) {
      mounts.ipad = header;
      if (view === 'ipad') { mount(); refresh(); }
    }

    group.addEventListener('pointerenter', e => { hovering = e.pointerType !== 'touch'; });
    group.addEventListener('pointerleave', () => { hovering = pressed = false; });
    group.addEventListener('pointerdown', () => { pressed = true; });
    for (const event of ['pointerup', 'pointercancel']) group.addEventListener(event, () => { pressed = false; });
    bubble.addEventListener('blur', () => {
      if (group.classList.contains('is-manual')) resetFeedback();
    });
    document.addEventListener('visibilitychange', schedule);
    ball.addEventListener('click', () => {
      if (group.hidden || !items.length) return;
      advance();
      pulse();
      status.textContent = text.textContent;
    });
    bubble.addEventListener('click', async () => {
      const value = text.textContent;
      if (!value || group.hidden) return;
      resetFeedback();
      const ticket = sequence;
      schedule();
      const ok = await writeClipboard(value);
      if (ticket !== sequence) return;
      if (ok) {
        group.classList.add('is-copied');
        action.textContent = uiText('agent.copied');
        step.textContent = uiText('agent.paste');
        feedback = setTimeout(resetFeedback, 5000);
      } else {
        group.classList.add('is-manual');
        action.textContent = uiText('agent.manual');
        bubble.focus({ preventScroll: true });
        window.getSelection()?.selectAllChildren(text);
      }
      status.textContent = action.textContent + ' · ' + step.textContent;
    });

    // Anchor the hit target to the projected orb. Keep the bubble on the
    // same side through small camera movements as the pointer approaches.
    const bubbleWidth = 266;
    let position = '';
    function project(point, canvas, moving) {
      if (view !== 'room') return;
      if (moving) { group.hidden = true; return; }
      const rect = canvas.getBoundingClientRect();
      const x = Math.round(rect.left + (point.x + 1) * rect.width / 2);
      const y = Math.round(rect.top + (1 - point.y) * rect.height / 2);
      const size = Math.max(48, Math.min(144, Math.round(point.diameter * rect.height)));
      const dock = point.z < -1 || point.z > 1 || x < 24 || x > innerWidth - 24 || y < 55 || y > innerHeight - 50;
      const roomRight = innerWidth - x - size / 2 - 20;
      const wasLeft = group.classList.contains('is-left');
      const left = roomRight < bubbleWidth + (wasLeft ? 24 : 0) && x > innerWidth / 2 + (wasLeft ? -18 : 18);
      // The distance to the reading stand scales with the projected orb.
      // Reserve enough room for the dial even on a short laptop display.
      const clearance = Math.max(170, size * 2.38);
      const width = Math.floor(Math.min(bubbleWidth, clearance, left ? x - size / 2 - 20 : roomRight));
      const next = dock ? 'dock' : [x, y, size, width, left].join();
      if (position !== next) {
        position = next;
        group.classList.toggle('is-docked', dock);
        group.classList.toggle('is-left', left);
        group.style.setProperty('--ag-x', x + 'px');
        group.style.setProperty('--ag-y', y + 'px');
        group.style.setProperty('--ag-size', size + 'px');
        group.style.setProperty('--ag-width', width + 'px');
      }
      if (group.hidden) group.hidden = false;
    }

    return {
      setView, project, refresh, attach,
      question: () => group.hidden ? '' : text.textContent,
      syncShot(id, shot) {
        if (view === 'film' && (id !== lastFilm || shot !== lastShot)) refresh();
      },
      get hovered() { return hovering || keyboardFocused(); },
      get onDesk() { return view === 'room' || !view; }
    };
  }
  window.ClassroomAgentGuide = { create, prompts, writeClipboard };
})();
