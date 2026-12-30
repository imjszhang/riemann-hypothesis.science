// Point SITE_URL at a built site. The same checks run on the local preview and public sites.
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { SITE_URL, ENGINE = 'chromium', PLAYWRIGHT_MODULE, CHROME_PATH, BROWSER_PROXY } = process.env;
const base = new URL(SITE_URL);
const driver = await import(PLAYWRIGHT_MODULE ? pathToFileURL(resolve(PLAYWRIGHT_MODULE)).href : 'playwright');
const browser = await driver[ENGINE].launch({
  headless: true,
  ...(ENGINE === 'chromium' && CHROME_PATH && { executablePath: CHROME_PATH }),
  ...(BROWSER_PROXY && { proxy: { server: BROWSER_PROXY } })
});
const failures = [];
try {
  for (const [width, height, from, to] of [[1440,900,'zh-CN','en'], [390,844,'en','zh-CN']]) {
    const page = await browser.newPage({viewport: {width, height}, locale: to, reducedMotion:'reduce'});
    page.setDefaultTimeout(30000);
    page.on('pageerror', e => failures.push(e.message));
    const requested = [];
    page.on('request', req => requested.push(new URL(req.url()).pathname));
    const click = id => page.locator('#' + id).click();
    const metadata = async lang => {
      const result = await page.evaluate(() => ({
        lang: document.documentElement.lang, title: document.title,
        description: document.querySelector('meta[name=description]').content,
        guide: document.querySelector('link[type="text/markdown"]').title,
        link: document.querySelector('link[type="text/markdown"]').href,
        poster: document.querySelector('#scene').src,
        file: document.querySelector('#tour-file').href,
        captions: document.querySelector('#tour-captions').href
      }));
      assert.equal(result.lang, lang);
      for (const key of ['description','guide','title']) assert.equal(/\p{Script=Han}/u.test(result[key]), lang === 'zh-CN');
      assert.equal(new URL(result.link).searchParams.get('lang'), lang);
      assert(result.poster.endsWith(lang === 'zh-CN' ? 'observatory.zh-CN.webp' : 'observatory.webp'));
      assert(result.file.endsWith('.' + lang + '.mp4') && result.captions.endsWith('.' + lang + '.vtt'));
    };
    const verify = async (lang, seconds, paused) => {
      await metadata(lang);
      await page.waitForFunction(({lang, seconds, paused}) => {
        const video = document.querySelector('#tour');
        const showing = [...video.textTracks].filter(track => track.mode === 'showing');
        return video.readyState >= 2 && video.currentSrc === document.querySelector('#tour-file').href &&
          video.duration === 78 && !video.seeking && video.paused === paused &&
          video.currentTime >= seconds - .15 && (paused || video.currentTime > seconds + .1) &&
          showing.length === 1 && showing[0].language === lang && showing[0].cues?.length === 19;
      }, {lang, seconds, paused});
      const current = await page.locator('#tour').evaluate(v => v.currentTime);
      assert(Math.abs(current - seconds) < (paused ? .2 : 3), JSON.stringify({seconds,current}));
      assert.equal(await page.locator('#tour-error').isVisible(), false);
    };
    await page.goto(new URL('?lang=' + from + '#building', base).href);
    await metadata(from);
    assert(!requested.some(path => /\.(mp4|vtt)$/.test(path)));
    await click('floor-4');
    await page.locator('#room-4 .room').click();
    await verify(from, 35, false);
    assert(!requested.some(path => path.endsWith('.' + to + '.mp4')));
    await page.locator('#tour').evaluate(v => { v.pause(); v.currentTime = 51.6; });
    await verify(from, 51.6, true);
    await click('tour-language');
    await verify(to, 51.6, true);
    await page.locator('#tour').evaluate(v => v.play());
    await verify(to, 51.6, false);
    const at = await page.locator('#tour').evaluate(v => v.currentTime);
    await click('tour-language');
    await verify(from, at, false);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('#tour').paused);
    await click('language');
    await click('watch-tour');
    await verify(to, 0, false);
    await page.keyboard.press('Escape');
    await page.locator('#tour-dialog').waitFor({state:'hidden'});
    await page.evaluate(() => window.scrollTo(0,0));
    await click('prev');
    await click('motion');
    await page.waitForFunction(() => document.querySelector('#loop').currentTime > 1);
    const time = await page.locator('#loop').evaluate(v => v.currentTime);
    await click('language');
    await page.waitForFunction(({lang, time}) => {
      const movie = document.querySelector('#loop');
      const name = lang === 'en' ? 'classroom' : 'classroom.zh-CN';
      return document.querySelector('#scene').src.endsWith(name + '.webp') &&
        movie.currentSrc.endsWith(name + '.mp4') && !movie.paused && movie.readyState >= 2 &&
        movie.currentTime >= time - .1 && movie.currentTime < time + 2;
    }, {lang:from, time});
    await page.close();
    console.log(base.hostname, ENGINE, width, from, '↔', to, 'passed');
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
