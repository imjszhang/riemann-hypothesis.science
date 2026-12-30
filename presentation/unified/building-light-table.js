/* The original PNG stays with its run. The reader can mark a rectangle
 * using source pixels, even if the display is scaled or scrolled. Only the
 * receipt and the selection enter the notebook or a new editable brief. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
  const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const isRun = value => typeof value === 'string' && /^run-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);
  function eligible(row) {
    return row?.ok && digest(row.recordSha256) && isRun(row.runId) && digest(row.plot?.sha256)
      && ['explore_prime_waves','explore_critical_strip_map'].includes(row.script);
  }
  function candidates(receipt) {
    return [receipt, receipt?.other].flatMap((row,i) => eligible(row)
      ? [{ slot: i ? 'B' : 'A', runId: row.runId, recordSha256: row.recordSha256, sha256: row.plot.sha256 }] : []);
  }
  function rectangle(a, b, { width, height }) {
    const left = clamp(Math.floor(Math.min(a.x,b.x)), 0, width - 1);
    const top = clamp(Math.floor(Math.min(a.y,b.y)), 0, height - 1);
    const right = clamp(Math.ceil(Math.max(a.x,b.x)), left + 1, width);
    const bottom = clamp(Math.ceil(Math.max(a.y,b.y)), top + 1, height);
    return { left, top, right, bottom };
  }
  function validBox(box, { width, height }) {
    return box && [box.left,box.top,box.right,box.bottom].every(Number.isInteger)
      && box.left >= 0 && box.top >= 0 && box.left < box.right && box.top < box.bottom
      && box.right <= width && box.bottom <= height;
  }
  function adjust(box, plate, dx, dy, resize) {
    if (!box) return rectangle({x:plate.width*.3, y:plate.height*.3},{x:plate.width*.7, y:plate.height*.7},plate);
    const { left, top, right, bottom } = box;
    if (resize) return {
      left, top, right:clamp(right + dx,left + 1,plate.width), bottom:clamp(bottom + dy,top + 1,plate.height)
    };
    const x = clamp(dx, -left, plate.width - right), y = clamp(dy, -top, plate.height - bottom);
    return { left:left + x, right:right + x, top:top + y, bottom:bottom + y };
  }
  const pixels = ({ box }) => box ? 'x [' + box.left + ', ' + box.right + ') y [' + box.top + ', ' + box.bottom + ')'
    : uiText('building.plateWhole');
  const name = script => script === 'explore_prime_waves' ? uiText('building.waves') : uiText('building.strip');
  function makeEntry(plates) {
    const figures = plates.map(({ slot, runId, script, parameters, recordSha256, sha256, width, height, language, box }) =>
      ({ slot, runId, script, parameters, recordSha256, sha256, width, height, language, box: box ? { ...box } : null }));
    return {
      type: 'result', title: uiText('building.plateNote', figures.map(v => name(v.script)).join(' / ')),
      source: uiText('building.plateSource'), params: { figures },
      summary: figures.map(v => [v.slot, v.runId, v.width + ' × ' + v.height, pixels(v)].join(' · ')).join('\n'),
      note: uiText('building.plateOrigin')
    };
  }
  function create({ host, el, button, post, idle, save, draft }) {
    const panel = document.getElementById('buildingLightTable');
    let origin, generation = 0, plates = [], attached = [], observer, zoom, mode, marking, ready, failed;
    const active = () => panel.open;
    const linked = () => host.bridgeConnected() && !host.boardWarning() &&
      attached.every(v => host.boardCards().some(card => card.runId === v.runId));
    const id = key => document.getElementById('plate' + key);
    function action(parent, key, title, fn, cls='bu-light-button') {
      const b = button(parent, title, fn, cls);
      b.id = 'plate' + key;
      return b;
    }
    function dispose() {
      observer?.disconnect();
      observer = null;
      for (const item of plates) item.img?.removeAttribute('src');
      plates = [];
      ready = false;
    }
    function close() {
      if (!active()) return false;
      generation++;
      dispose();
      attached = [];
      panel.close();
      panel.replaceChildren();
      idle(false);
      if (origin?.isConnected) origin.focus({ preventScroll:true });
      origin = null;
      return true;
    }
    function error() {
      generation++;
      dispose();
      failed = true;
      const body = id('Views');
      id('Status').textContent = '';
      body.classList.remove('is-pair');
      body.replaceChildren();
      el(body, 'p','bu-light-empty',uiText('building.plateError')).setAttribute('role','alert');
      id('Bar').hidden = id('Foot').hidden = true;
    }
    async function fetchPlate(item) {
      const { runId, recordSha256, sha256, slot, box } = item;
      const data = await post('verify', { runId, plot: recordSha256, lang: window.ClassroomI18n.locale });
      if (!data.ok || data.runId !== runId || data.recordSha256 !== recordSha256 || data.sha256 !== sha256 ||
          !data.base64 || data.base64.length > 5592408 || (box && !validBox(box, data))) throw new Error('plot-mismatch');
      const bytes = Uint8Array.from(atob(data.base64), char => char.charCodeAt(0));
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      const checked = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
      if (checked !== sha256) throw new Error('plot-mismatch');
      const img = new Image();
      img.draggable = false;
      img.src = 'data:image/png;base64,' + data.base64;
      await img.decode();
      if (img.naturalWidth !== data.width || img.naturalHeight !== data.height) throw new Error('plot-size');
      const { script, parameters, width, height, language } = data;
      return { runId, recordSha256, sha256, slot, script, parameters, width, height, language, img, box:box || null };
    }
    function size(item, center) {
      const { view, sheet, width, height } = item;
      if (!view.clientWidth || !view.clientHeight) return;
      const fit = Math.min(view.clientWidth/width, view.clientHeight/height);
      const scale = zoom || fit;
      const [x,y] = center || [
        (view.scrollLeft + view.clientWidth/2) / Math.max(view.clientWidth, sheet.offsetWidth),
        (view.scrollTop + view.clientHeight/2) / Math.max(view.clientHeight, sheet.offsetHeight)
      ];
      sheet.style.width = Math.floor(width * scale) + 'px';
      sheet.style.height = Math.floor(height * scale) + 'px';
      view.scrollLeft = width * scale * x - view.clientWidth/2;
      view.scrollTop = height * scale * y - view.clientHeight/2;
    }
    function center(item) {
      const { box, width, height } = item;
      return box ? [(box.right+box.left)/2/width, (box.bottom+box.top)/2/height] : [.5,.5];
    }
    function update(item) {
      const { box, width, height, mark, label, remove, view } = item;
      mark.hidden = !box;
      remove.hidden = !box;
      if (box) Object.assign(mark.style, {
        left: 100 * box.left/width + '%', top: 100 * box.top/height + '%',
        width: 100 * (box.right-box.left)/width + '%', height: 100 * (box.bottom-box.top)/height + '%'
      });
      label.textContent = pixels(item);
      view.setAttribute('aria-label', item.slot + ' · ' + name(item.script) + ' · ' + label.textContent);
      id('Status').textContent = '';
    }
    function interact(item) {
      const { view, sheet, width, height } = item;
      let drag;
      function read(event) {
        const rect = sheet.getBoundingClientRect();
        return { x: (event.clientX - rect.left) * width / rect.width,
          y: (event.clientY - rect.top) * height / rect.height };
      }
      sheet.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || (!marking && (!zoom || e.pointerType !== 'mouse'))) return;
        e.preventDefault();
        view.focus({ preventScroll:true });
        sheet.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, point: read(e), input: [e.clientX, e.clientY], prior: item.box,
          left: view.scrollLeft, top: view.scrollTop, select: marking };
      });
      function dragTo(e) {
        if (drag?.id !== e.pointerId) return;
        const dx = e.clientX - drag.input[0], dy = e.clientY - drag.input[1];
        if (drag.select) {
          item.box = rectangle(drag.point,read(e),item);
          if (e.type === 'pointerup' && Math.hypot(dx,dy) < 4) {
            const { x,y } = drag.point;
            item.box = rectangle({x:x-width*.055,y:y-height*.055},{x:x+width*.055,y:y+height*.055},item);
          }
          update(item);
        } else {
          view.scrollLeft = drag.left - dx;
          view.scrollTop = drag.top - dy;
        }
        if (e.type === 'pointerup') drag = null;
      }
      sheet.addEventListener('pointermove',dragTo);
      sheet.addEventListener('pointerup',dragTo);
      sheet.addEventListener('lostpointercapture', e => {
        if (drag?.id !== e.pointerId) return;
        if (drag.select) { item.box = drag.prior; update(item); }
        drag = null;
      });
      view.addEventListener('keydown', e => {
        const arrows = {ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};
        if (!marking || !Object.hasOwn(arrows,e.key)) return;
        e.preventDefault();
        const [x,y] = arrows[e.key];
        const step = e.altKey ? 1 : Math.max(2,Math.round(Math.min(width,height)/80));
        item.box = adjust(item.box,item,x*step,y*step,e.shiftKey);
        update(item);
        if (zoom) size(item,center(item));
      });
    }
    function view(parent,item) {
      const card = item.card = el(parent,'article','bu-light-card');
      card.id = 'plateCard' + item.slot;
      const top = el(card,'header','bu-light-title');
      el(top,'b','',item.slot);
      const heading = el(top,'div');
      const text = [name(item.script),item.runId.slice(4,12),item.language].filter(Boolean).join(' · ');
      el(heading,'strong','',text).title = item.runId;
      const params = Object.entries(item.parameters).map(([key,value]) => key+'='+value).join(' · ');
      el(heading,'small','',params);
      const pane = item.view = el(card,'div','bu-light-view');
      pane.tabIndex = 0;
      pane.setAttribute('role','group');
      pane.setAttribute('aria-describedby','plateInstructions');
      const sheet = item.sheet = el(pane,'div','bu-light-sheet');
      item.img.alt = text + ' · ' + params;
      sheet.append(item.img);
      item.mark = el(sheet,'span','bu-light-box');
      item.mark.setAttribute('aria-hidden','true');
      const status = el(card,'div','bu-light-footer');
      const source = el(status,'small','',item.width + ' × ' + item.height);
      source.title = 'PNG  ·  SHA-256  ' + item.sha256;
      item.label = el(status,'span');
      item.label.setAttribute('aria-live','polite');
      item.remove = action(status,'Clear'+item.slot,uiText('building.plateClear'),()=>{
        item.box = null;
        update(item);
        item.view.focus({ preventScroll:true });
      });
      update(item);
      interact(item);
      observer.observe(pane);
    }
    function layout(recenter = false) {
      id('Views').classList.toggle('is-pair',mode === 'both');
      for (const v of plates) {
        v.card.hidden = mode !== 'both' && mode !== v.slot;
        if (!v.card.hidden) size(v,recenter && center(v));
      }
      for (const [key,value] of Object.entries({ Pair: mode === 'both', A: mode === 'A', B: mode === 'B',
        Fit: zoom === 0, One: zoom === 1, Two: zoom === 2, Mark: marking })) {
        id(key)?.setAttribute('aria-pressed',String(value));
      }
      panel.classList.toggle('is-marking',marking);
      id('Instructions').textContent = marking ? uiText('building.plateDraw') :
        plates.length === 2 ? uiText('building.plateTwo') : uiText('building.plateSingle');
    }
    function show() {
      const root = id('Views');
      root.replaceChildren();
      id('Bar').hidden = id('Foot').hidden = false;
      const buttons = id('Bar');
      if (plates.length === 2) {
        const group = el(buttons,'div','bu-light-tools');
        for (const [key,value,title] of [['Pair','both',uiText('building.platePair')],['A','A','A'],['B','B','B']]) {
          action(group,key,title,()=>{ mode = value; layout(true); });
        }
      }
      const zooms = el(buttons,'div','bu-light-tools');
      for (const [key,value,title] of [['Fit',0,uiText('building.plateFit')],['One',1,'100%'],['Two',2,'200%']]) {
        action(zooms,key,title,()=>{ zoom = value; layout(true); });
      }
      action(buttons,'Mark',uiText('building.plateMark'),()=>{
        marking = !marking;
        layout();
        if (marking) plates.find(v=>!v.card.hidden).view.focus({preventScroll:true});
      });
      observer = new ResizeObserver(entries => {
        for (const item of plates) if (entries.some(e=>e.target === item.view)) size(item);
      });
      plates.forEach(item => view(root,item));
      const foot = id('Foot');
      el(foot,'p').id = 'plateInstructions';
      const row = el(foot,'div','bu-light-tools');
      action(row,'Save',uiText('building.plateSave'),()=>{
        save(makeEntry(plates));
        id('Status').textContent = host.dossier.isPersistent() ? uiText('building.saved') : uiText('building.session');
      });
      action(row,'Brief',uiText('building.plateAsk'),()=>{
        const note = makeEntry(plates);
        close();
        draft(note);
      },'bu-light-button is-accent');
      ready = true;
      layout(true);
    }
    function frame() {
      const focused = panel.contains(document.activeElement) && document.activeElement.id;
      observer?.disconnect();
      panel.replaceChildren();
      const head = el(panel,'div','bu-light-head');
      el(head,'h2','',uiText('building.plateTitle')).id = 'plateTitle';
      const message = el(head,'span','bu-light-message');
      message.setAttribute('role','status');
      message.id = 'plateStatus';
      const exit = action(head,'Exit','×',close);
      exit.setAttribute('aria-label',uiText('building.plateClose'));
      el(panel,'div','bu-light-bar').id = 'plateBar';
      el(panel,'div','bu-light-wall').id = 'plateViews';
      el(panel,'div','bu-light-foot').id = 'plateFoot';
      if (ready) show();
      else if (failed) error();
      else {
        id('Bar').hidden = id('Foot').hidden = true;
        el(id('Views'),'p','bu-light-empty',uiText('building.plateLoading')).setAttribute('role','status');
      }
      (document.getElementById(focused) || exit).focus({ preventScroll:true });
    }
    async function open(rows) {
      if (active() || !Array.isArray(rows) || !rows.length || rows.length > 2) return;
      attached = rows.filter(row => row && ['A','B'].includes(row.slot) && isRun(row.runId) &&
        digest(row.recordSha256) && digest(row.sha256));
      origin = document.activeElement;
      zoom = 0;
      marking = ready = failed = false;
      mode = attached.length === 2 ? 'both' : attached[0]?.slot;
      const seq = ++generation;
      panel.showModal();
      idle(true);
      frame();
      if (attached.length !== rows.length || new Set(attached.map(v=>v.slot)).size !== rows.length || !linked()) { error(); return; }
      try {
        const result = await Promise.all(attached.map(fetchPlate));
        if (seq !== generation || !active()) return;
        if (!linked()) { error(); return; }
        plates = result;
        show();
      } catch { if (seq === generation) error(); }
    }
    panel.addEventListener('cancel', e => { e.preventDefault(); close(); });
    panel.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    return {
      open, close, active,
      refresh() { if (active()) frame(); },
      changed() { if (active() && !linked()) error(); }
    };
  }
  window.ClassroomLightTable = Object.freeze({ create, candidates, rectangle, validBox, adjust, makeEntry });
})();
