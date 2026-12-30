/* Show what actually crossed the localhost bridge. A page loopback and a
 * tool echo have independent receipts. Neither can publish a request. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  function create(ctx) {
    const { el, button, copy, date, refresh, viewer, signalAt } = ctx;
    let loop = null;
    const isOpen = () => ctx.isOpen('brief') && document.getElementById('buildingTab-connect')?.getAttribute('aria-pressed') === 'true';
    async function probe() {
      const attempt = loop = { viewer: viewer(), pending: true };
      refresh();
      const start = performance.now();
      try {
        const reply = await ctx.post('command', {
          viewer: attempt.viewer, action: 'signal', params: { source: 'page' }, timeoutMs: 3100
        }, 4400);
        attempt.ok = reply.ok && reply.result?.viewer === attempt.viewer && Boolean(reply.result?.receivedAt);
        attempt.elapsed = Math.max(1, Math.round(performance.now() - start));
      } catch { attempt.ok = false; }
      attempt.pending = false;
      if (isOpen() && loop === attempt) refresh();
    }
    function render(parent, write) {
      const id = viewer();
      const linked = ctx.bridgeConnected() && Boolean(id);
      const banner = el(parent, 'div', 'bu-signal');
      const address = el(banner, 'div');
      el(address, 'small', '', linked ? uiText('building.linkSession') : uiText('building.linkAlone'));
      el(address, 'b', '', linked ? id : uiText('building.linkTitle')).id = 'classroomViewer';
      const lights = el(banner, 'span', 'bu-signal-lights');
      lights.setAttribute('aria-hidden', 'true');
      const lamp = (test, tone) => el(lights, 'i', test ? 'is-on ' + tone : '');
      lamp(linked, 'is-local');
      lamp(linked && loop?.viewer === id && loop.ok, 'is-check');
      lamp(linked && signalAt(), 'is-tool');
      el(parent, 'p', 'bu-lead', uiText('building.linkIntro'));
      function step(num, text) {
        const block = el(parent, 'section', 'bu-card bu-link-step');
        el(block, 'h3', '', String(num).padStart(2, '0') + '   ·   ' + text);
        return block;
      }
      if (!linked) {
        const open = step(1, uiText('building.linkStepFile'));
        if (location.protocol === 'http:') el(open, 'p', 'bu-note', uiText('building.linkPreviewWait'));
        el(open, 'p', '', uiText('building.linkFileHint'));
        const start = 'npm run preview -- --lang ' + window.ClassroomI18n.locale;
        el(open, 'pre', '', start);
        button(open, uiText('building.linkPreview'), () => copy(start), 'bu-primary').id = 'viewerPreview';
      } else {
        const one = step(1, uiText('building.linkStepOne'));
        el(one, 'p', 'bu-meta', uiText('building.linkLoopHint'));
        const line = el(one, 'div', 'bu-actions');
        const control = button(line, uiText('building.linkEcho'), probe);
        control.id = 'viewerTest';
        control.disabled = loop?.viewer === id && loop.pending;
        if (loop?.viewer === id) {
          const result = el(line, 'span', loop.ok || loop.pending ? 'bu-badge' : 'bu-error',
            loop.pending ? uiText('building.linkWait') : loop.ok ? uiText('building.linkGood', loop.elapsed) : uiText('building.linkBad'));
          result.id = 'viewerResult';
          result.dataset.pass = String(Boolean(loop.ok));
          result.setAttribute('role', 'status');
        }
        const two = step(2, uiText('building.linkStepTwo'));
        const status = el(two, 'p', signalAt() ? 'bu-callout' : 'bu-note',
          signalAt() ? uiText('building.linkToolSeen', date(signalAt())) : uiText('building.linkToolNone'));
        status.id = 'viewerTool';
        status.dataset.seen = String(Boolean(signalAt()));
        status.setAttribute('role', 'status');
        el(two, 'p', '', uiText('building.linkToolHint'));
        const command = 'node scripts/classroom-cli.mjs signal --viewer ' + id + ' --bridge-url ' + location.origin;
        const request = uiText('building.linkRequest', id) + '\n\n' + command;
        el(two, 'pre', '', command).id = 'viewerCommand';
        const buttons = el(two, 'div', 'bu-actions');
        button(buttons, uiText('building.linkCopy'), () => copy(request), 'bu-primary').id = 'viewerInvite';
        button(buttons, uiText('building.linkCode'), () => copy(command)).id = 'viewerCopy';
        const extra = ctx.details(two, uiText('building.linkHelp'), 'viewerDetails');
        el(extra, 'p', '', uiText('building.linkMCP'));
        el(extra, 'pre', '', 'RIEMANN_BRIDGE_URL=' + location.origin + '\n\nclassroom_signal\n' + JSON.stringify({ viewer: id }));
        el(extra, 'p', '', uiText('building.linkLive'));
        el(extra, 'pre', '', 'node scripts/classroom-cli.mjs state --viewer ' + id + ' --bridge-url ' + location.origin);
        el(two, 'p', 'bu-meta', uiText('building.linkScope'));
      }
      const last = step(linked ? 3 : 2, uiText('building.linkStepThree'));
      el(last, 'p', '', uiText('building.linkStepText'));
      const actions = el(last, 'div', 'bu-actions');
      button(actions, uiText('building.linkStart'), write).id = 'viewerWrite';
      button(actions, uiText('building.linkDemo'), () =>
        ctx.go({ target: 'claims', focus: { claim: 'claim:oai-003-scope' } }), 'bu-subtle').id = 'viewerDemo';
    }
    return { render };
  }
  window.ClassroomConnect = Object.freeze({ create });
})();
