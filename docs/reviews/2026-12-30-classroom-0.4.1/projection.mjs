// Run the actual downloaded HTML offline. Optional Playwright, no project dependencies.
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { BUILD, ENGINE = 'chromium', PLAYWRIGHT_MODULE, CHROME_PATH } = process.env;
const driver = await import(PLAYWRIGHT_MODULE ? pathToFileURL(resolve(PLAYWRIGHT_MODULE)).href : 'playwright');
const browser = await driver[ENGINE].launch({
  headless: true, ...(ENGINE === 'chromium' && CHROME_PATH && { executablePath: CHROME_PATH })
});
const url = pathToFileURL(resolve(BUILD, 'presentation.html')).href;
const copy = {
  en: ['Example seminar', 'ζ relief', 'What can finite zeros show?', 'the 7/8 boundary', 'Move σ', 'searches on the critical line'],
  'zh-CN': ['研讨示例', 'ζ 地形', '有限个零点能说明什么', '7/8 边界', '把 σ 从', '临界线求零点']
};
const note = 'Private 私人追问 · Keep σ=0.55?';
const errors = [];
try {
  for (const [width, height, from] of [[1440,900,'zh-CN'], [320,568,'en'], [390,844,'zh-CN'], [740,360,'en']]) {
    const to = from === 'en' ? 'zh-CN' : 'en';
    const page = await browser.newPage({ viewport: {width, height}, reducedMotion: 'reduce', acceptDownloads: true });
    page.setDefaultTimeout(8000);
    page.on('pageerror', err => errors.push(err.message));
    const get = id => page.locator('#' + id);
    const click = id => get(id).click();
    const check = async (language, slide, revealed = true) => {
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      assert.equal(await get('projectionIndex').inputValue(), String(slide));
      assert.equal(await get('projectionReveal').getAttribute('aria-expanded'), String(revealed));
      assert((await get('projectionHeading').innerText()).includes(copy[language][Math.max(1, slide)]));
      for (const id of ['projectionLanguage','projectionHandout','projectionClose','projectionIndex','projectionNotes','projectionNext','projectionPrev','projectionReveal']) {
        const rect = await get(id).boundingBox();
        assert(rect && rect.x >= -1 && rect.x+rect.width <= width+1 && rect.y >= -1 && rect.y+rect.height <= height+1,
          JSON.stringify({width, height, id, rect}));
      }
    };
    await page.goto(url + '?place=room&floor=4&station=journal&panel=guest&lang=' + from);
    await click('guestDemo');
    await check(from, 0, false);
    await get('projectionIndex').selectOption('2');
    await click('projectionReveal');
    await click('projectionNotes');
    await get('projectionQuestion').fill(note);
    await click('projectionLanguage');
    await check(to, 2);
    assert.equal(await get('projectionQuestion').inputValue(), note);
    await click('projectionFold');
    assert((await get('projectionSlide').innerText()).includes(copy[to][5]));
    await click('projectionLanguage');
    await check(from, 2);
    await click('projectionClose');
    assert.equal(await get('guestIndex').inputValue(), '2');
    await click('languageToggle');
    assert((await page.locator('.bu-guest-strip').innerText()).includes(copy[to][4]));
    await click('guestShow');
    await check(to, 2, false);
    const [download] = await Promise.all([page.waitForEvent('download'), click('projectionHandout')]);
    const text = await readFile(await download.path(), 'utf8');
    const print = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      return { lang: doc.documentElement.lang, body: doc.body.textContent,
        titles: [...doc.querySelectorAll('article h2')].map(node => node.textContent) };
    }, text);
    assert.equal(print.lang, to);
    assert.equal(print.titles.length, 4);
    for (const part of copy[to]) assert(print.body.includes(part), part);
    for (const part of [...copy[from], note]) assert(!print.body.includes(part), part);
    await click('projectionNotes');
    assert.equal(await get('projectionQuestion').inputValue(), note);
    await click('projectionDraft');
    const draft = await get('taskText').inputValue();
    assert(draft.includes(note) && draft.includes(copy[to][2]) && draft.includes(copy[to][5]));
    assert(!draft.includes(copy[from][2]) && !draft.includes(copy[from][5]));
    // Load a real older export. Interface translations must leave the author's text intact.
    await page.goto(url + '?place=room&floor=4&station=journal&panel=guest&lang=' + from);
    const old = new URL('../2026-12-30-research-building/reading-notes.' + from + '.json', import.meta.url);
    const buffer = await readFile(old);
    const original = JSON.parse(buffer);
    await get('guestFile').setInputFiles({name:'reading-notes.json', mimeType:'application/json', buffer});
    await click('guestShow');
    await get('projectionIndex').selectOption('2');
    await click('projectionLanguage');
    assert.equal(await get('projectionHeading').textContent(), original.records[2].title);
    await click('projectionClose');
    assert.equal(await page.locator('.bu-guest-strip h3').textContent(), original.title);
    assert.equal(await page.locator('.bu-guest-strip p').textContent(), original.question);
    await page.close();
    console.log(ENGINE, width, height, from, '→', to, 'passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
