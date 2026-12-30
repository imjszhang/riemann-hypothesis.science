/* The same six guided readings are available to the offline reader,
 * to a connected page, and in the Agent's tool catalogue. */
(function () {
  'use strict';
  function catalog(uiText) {
    const at = (target, caption, focus = {}) => ({ target, focus, caption });
    const pair = view => ({ left: 'archive:oai-family-003', right: 'archive:alpoge-rh', view });
    return [
      { id: 'latest', title: uiText('building.routeNew'), steps: [
        at('watch', uiText('building.routeNew1'), { view: 'topics' }),
        at('radar', uiText('building.routeNew2')),
        at('history', uiText('building.routeNew3')),
        at('inbox', uiText('building.routeNew4'), { view: 'pending' })
      ] },
      { id: 'scope', title: uiText('building.routeScope'), steps: [
        at('compare', uiText('building.routeScope1'), pair('scope')),
        at('compare', uiText('building.routeScope2'), pair('checks')),
        at('compare', uiText('building.routeScope3'), pair('sources')),
        at('library', uiText('building.routeScope4'), { volume: 'ref:lean-joint-statement' })
      ] },
      { id: 'curve', title: uiText('building.routeCurve'), steps: [
        at('waves', uiText('building.routeCurve1'), { k: 1, ref: 5 }),
        at('waves', uiText('building.routeCurve2'), { k: 5, ref: 1, sample: 1179 }),
        at('experiments', uiText('building.routeCurve3'), { script: 'explore_prime_waves' }),
        at('replicate', uiText('building.routeCurve4'))
      ] },
      { id: 'relief', title: uiText('building.terrainRoute'), steps: [
        at('zeros', uiText('building.terrainStep1'), { pair: 1 }),
        at('experiments', uiText('building.terrainStep2'), { view: 'terrain', anchor: 1, zoom: 'wide', column: 32, row: 32 }),
        at('experiments', uiText('building.terrainStep3'), { view: 'terrain', anchor: 1, zoom: 'near', column: 52, row: 32 }),
        at('watch', uiText('building.terrainStep4'), { view: 'claims', claim: 'claim:finite-not-proof' })
      ] },
      { id: 'editions', title: uiText('building.routeEdits'), steps: [
        at('radar', uiText('building.routeEdits1')),
        at('inbox', uiText('building.routeEdits2'), { view: 'papers' }),
        at('inbox', uiText('building.routeEdits3'), { view: 'pending' }),
        at('brief', uiText('building.routeEdits4'))
      ] },
      { id: 'reader', title: uiText('building.routeReader'), steps: [
        at('library', uiText('building.routeReader1'), { volume: 'book:open-questions' }),
        at('library', uiText('building.routeReader2'), { volume: 'kb:source-guide' }),
        at('brief', uiText('building.routeReader3')),
        at('journal', uiText('building.routeReader4'))
      ] }
    ];
  }

  const ids = Object.freeze(catalog(key => key).map(row => row.id));
  function select(rows, id, step = 1) {
    const trail = rows.find(row => row.id === id);
    if (!trail || !Number.isInteger(step) || step < 1 || step > trail.steps.length) return null;
    const { target, focus } = trail.steps[step - 1];
    return { target, focus: { ...focus }, trail: { id, step } };
  }
  function fromSearch(params, rows) {
    if (params.getAll('trail').length !== 1) return null;
    const match = /^([a-z]+)(?:\.([1-9]))?$/.exec(params.get('trail'));
    return match ? select(rows, match[1], Number(match[2] || 1)) : null;
  }
  const token = ({ id, step }) => step === 1 ? id : id + '.' + step;
  const link = (position, lang) => '?place=room&trail=' + token(position) + '&lang=' + lang;
  const api = Object.freeze({ catalog, ids, select, fromSearch, token, link });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.ClassroomTrails = api;
})();
