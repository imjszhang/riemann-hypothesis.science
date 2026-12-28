import corrections from '../presentation/i18n/zh-CN/content.json' with { type: 'json' };
import narration from '../presentation/i18n/narration.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { storyboardForRender } from '../scripts/render-storyboard.mjs';
import research from '../presentation/research/archives.json' with { type: 'json' };

const root = fileURLToPath(new URL('../research/starters/', import.meta.url));
const han = /\p{Script=Han}/u;

test('all five Python starters localize help and argument errors with only the standard library', t => {
  const python = process.env.RIEMANN_PYTHON || 'python3';
  const run = (...args) => spawnSync(python, ['-S', '-B', ...args], {
    encoding: 'utf8', cwd: root, env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
  });
  if (run('--version').error?.code === 'ENOENT') return t.skip('Optional Python interpreter unavailable');
  const flags = {
    zero_calculator: '--first', zero_spacing: '--bins', zeta_value: '--sigma',
    explore_prime_waves: '--points', explore_critical_strip_map: '--grid-t'
  };
  for (const [name, option] of Object.entries(flags)) {
    const file = name + '.py';
    const en = run(file, '--help');
    const zh = run(file, '--help', '--lang', 'zh-CN');
    assert.equal(en.status, 0, en.stderr);
    assert.equal(zh.status, 0, zh.stderr);
    assert.doesNotMatch(en.stdout, han);
    assert.match(zh.stdout, /输出语言/);
    assert.deepEqual(en.stdout.match(/--[\w-]+/g), zh.stdout.match(/--[\w-]+/g), name);
    const bad = run(file, '--lang=zh', option, 'bad');
    assert.equal(bad.status, 2, name);
    assert.match(bad.stderr, /错误/);
    assert(!bad.stderr.includes('Traceback'));
  }
});

test('MP4 export selects the same titles, captions, voice language and shot references as the reader', async () => {
  for (const original of research.storyboards) {
    const archive = original.archiveId;
    const en = await storyboardForRender({ archive });
    const zh = await storyboardForRender({ archive, language: 'zh' });
    assert.equal(en.language, 'en');
    assert.equal(zh.language, 'zh-CN');
    assert.doesNotMatch(en.storyboard.title, han);
    assert.equal(zh.storyboard.title, corrections[original.id]?.text.title ?? original.title);
    assert.doesNotMatch(zh.storyboard.title, /7\/8 不是 87\.5%/);
    for (const [i, shot] of original.shots.entries()) {
      const script = narration[original.id][shot.id];
      assert.equal(en.shots[i].narration, script.en);
      assert.equal(zh.shots[i].narration, script['zh-CN']);
      assert.equal(en.shots[i].narrationLanguage, 'en');
      assert.equal(zh.shots[i].narrationLanguage, 'zh');
      assert.equal(en.shots[i].sourceRef, shot.sourceRef);
      assert.equal(zh.shots[i].duration, shot.duration);
    }
  }
  await assert.rejects(storyboardForRender({ lang: 'de' }), /Unsupported/);
});

test('MP4 export respects imported film wording and uses the available track for each shot', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'classroom-tracks-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const storyboard = join(dir, 'personal.film.json');
  const custom = {
    id: 'sb:family-003', title: 'My observations', language: 'en',
    shots: [{ narration: 'First', narrationZh: '第一镜' }, { narration: 'Second' }]
  };
  await writeFile(storyboard, JSON.stringify(custom));
  const rendered = await storyboardForRender({ storyboard, lang: 'zh-CN' });
  assert.deepEqual(rendered.storyboard, custom);
  assert.deepEqual(rendered.shots.map(x => [x.narration, x.narrationLanguage]), [['第一镜', 'zh'], ['Second', 'en']]);
});
