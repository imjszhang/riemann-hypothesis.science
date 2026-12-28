import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { classroomLocale } from '../test-support/locale.mjs';

const source = await readFile(new URL('../presentation/unified/agent-guide.js', import.meta.url), 'utf8');
function guide(globals = {}) {
  const window = {};
  runInNewContext(source, { window, ...globals }, { filename: 'agent-guide.js' });
  return window.ClassroomAgentGuide;
}

for (const lang of ['en', 'zh-CN']) {
  const { t } = classroomLocale(lang);
  const { prompts } = guide();
  const build = (view, state = {}) => Array.from(prompts(view, state, t));

  test('One set of short, localized prompts for the current scene · ' + lang, () => {
    assert.deepEqual(build(''), []);
    assert.deepEqual(build('board'), []);
    assert.deepEqual(build('room'), ['intro', 'tour', 'startFilm', 'firstBook', 'lab', 'language', 'notes'].map(k => t('agent.' + k)));
    const lists = [build('room'), build('shelf')];
    for (let slot = 1; slot <= 6; slot++) {
      const tips = build('board', { focusedBoard: { slot } });
      assert.equal(tips[0], t('agent.board', slot));
      assert.ok(tips.every(line => line.includes(String(slot))));
      lists.push(tips);
    }
    for (const n of [1, 3, 13]) {
      const state = { book: { page: n, title: 'PRIVATE' }, cinema: { shot: n, filmTitle: 'PRIVATE' } };
      for (const view of ['book', 'film']) {
        const tips = build(view, state);
        assert.equal(tips[0], t(view === 'book' ? 'agent.page' : 'agent.shot', n));
        assert.ok(tips.every(line => line.includes(String(n))));
        lists.push(tips);
      }
    }
    for (const view of ['archive', 'catalog', 'feed', 'overview']) lists.push(build('ipad', { ipad: { view } }));
    for (const tips of lists) {
      assert.ok(tips.length >= 3);
      assert.equal(new Set(tips).size, tips.length);
      for (const line of tips) {
        assert.ok(line.length > 0 && line.length <= (lang === 'en' ? 48 : 22), line);
        assert.doesNotMatch(line, /PRIVATE|undefined|\{\d+\}|null|\n/);
        if (lang === 'en') assert.doesNotMatch(line, /\p{Script=Han}/u);
        else assert.match(line, /\p{Script=Han}/u);
      }
    }
  });

  test('The first question stands alone and copy instructions stay out of it · ' + lang, () => {
    const [question] = build('room');
    assert.equal(question, lang === 'en' ? 'What is the Riemann hypothesis?' : '黎曼猜想说的是什么？');
    assert.equal(t('agent.nextTip'), lang === 'en' ? 'Next tip' : '换一句');
    assert.match(t('agent.copy'), lang === 'en' ? /copy/i : /复制/);
    assert.match(t('agent.send'), lang === 'en' ? /AI assistant/ : /AI 助手/);
    assert.match(t('agent.paste'), lang === 'en' ? /paste.*send/i : /粘贴.*发送/);
    for (const key of ['nextTip', 'copy', 'send', 'copied', 'paste']) assert.ok(!question.includes(t('agent.' + key)));
  });

  test('iPad prompts reflect the selected view and available cards · ' + lang, () => {
    const first = (view, boardCardCount) => build('ipad', { ipad: { view, boardCardCount } })[0];
    assert.equal(first('feed', 0), t('agent.firstCard'));
    assert.equal(first('feed', 3), t('agent.review'));
    assert.equal(first('archive', 0), t('agent.check'));
    assert.equal(first('catalog', 1), t('agent.check'));
  });
}

test('Clipboard fallback restores focus and never reports a failed copy as successful', async () => {
  const value = '请解释 Re(s) > 7/8 · <source>';
  let saved, restored = 0, removed = 0, selected = 0;
  const root = { append(input) { assert.equal(input.value, value); } };
  const navigator = { clipboard: { async writeText(text) { saved = text; } } };
  const document = {
    activeElement: { focus() { restored++; } },
    createElement: () => ({ style: {}, select() { selected++; }, remove() { removed++; } }),
    execCommand: () => false
  };
  const { writeClipboard } = guide({ document, navigator });
  assert.equal(await writeClipboard(value, root), true);
  assert.equal(saved, value);
  assert.equal(selected, 0);
  navigator.clipboard.writeText = async () => { throw Error('permission denied'); };
  assert.equal(await writeClipboard(value, root), false);
  document.execCommand = command => command === 'copy';
  assert.equal(await writeClipboard(value, root), true);
  delete navigator.clipboard;
  document.execCommand = () => { throw Error('blocked'); };
  assert.equal(await writeClipboard(value, root), false);
  assert.deepEqual([selected, restored, removed], [3, 3, 3]);
});
