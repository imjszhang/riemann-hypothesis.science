// Optional end-to-end check. Use an installed Playwright and a built HTML
// file. All mutable bridge paths, browser profiles and test cards are isolated.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startBridgeServer } from '../../../mcp/bridge.mjs';
import { createMcpHandler } from '../../../mcp/server.mjs';
import { runCli } from '../../../scripts/classroom-cli.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const { PLAYWRIGHT_MODULE, CHROME_PATH, BUILD, ENGINE = 'chromium', LANG_TAG = 'zh-CN' } = process.env;
assert(['zh-CN', 'en'].includes(LANG_TAG) && ['chromium','webkit'].includes(ENGINE));
const zh = LANG_TAG === 'zh-CN';
const driver = await import(PLAYWRIGHT_MODULE ? pathToFileURL(resolve(PLAYWRIGHT_MODULE)).href : 'playwright');
const outDir = resolve(BUILD || join(root, '.local', 'build'));
const html = await readFile(join(outDir, 'presentation.html'));
const output = process.argv[2] && resolve(process.argv[2]);
if (output) await mkdir(output); // a new directory, never replace evidence
const tmp = await mkdtemp(join(tmpdir(), 'classroom-seminar-'));
let browser, server, agent;
const failures = [];
const cli = async (...argv) => {
  const result = await runCli(argv, { rootDir: root, bridgeUrl: server.url });
  assert.equal(result.exitCode ?? 0, 0, result.data?.error);
  assert.notEqual(result.data?.ok, false, result.data?.error);
  return result.data;
};
const connect = async (width, height) => {
  const page = await browser.newPage({
    viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 800,
    acceptDownloads: true, serviceWorkers: 'block'
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => failures.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === server.url || !/^https?:$/.test(url.protocol)) return route.continue();
    failures.push('External request to ' + url.origin);
    return route.abort();
  });
  await page.goto(server.previewUrl + '?place=room&floor=4&station=brief&panel=connect&lang=' + LANG_TAG);
  await page.locator('#viewerTest').waitFor();
  const viewer = await page.locator('#classroomViewer').innerText();
  const visit = (...args) => cli('building', ...args, '--viewer', viewer);
  const state = () => page.evaluate(() => window.PresentationApp.getClassroomState().building);
  return { page, viewer, visit, state };
};
try {
  server = await startBridgeServer({
    rootDir: root, outDir, port: 0, boardFilePath: join(tmp,'board.json'), filmsFilePath: join(tmp,'films.json'),
    userFilmsDir: join(tmp,'clips'), ttsCacheDir: join(tmp,'audio'),
    async researchFetch() { failures.push('Unexpected public check'); throw Error(failures.at(-1)); }
  });
  agent = await createMcpHandler({ rootDir: root, bridgeUrl: server.url, autoServe: false });
  browser = await driver[ENGINE].launch({
    headless: true,
    ...(ENGINE === 'chromium' && CHROME_PATH ? { executablePath: CHROME_PATH } : {})
  });
  const teacher = await connect(1360, 838), reader = await connect(390, 844);
  assert.notEqual(teacher.viewer, reader.viewer);
  const main = teacher.page, guest = reader.page;
  await reader.visit('brief', '--view', 'write');
  const draft = guest.locator('#taskText');
  await draft.fill('draft-held-in-one-tab');
  await draft.evaluate(field => field.setSelectionRange(3, 9));
  const ack = await agent.callTool('classroom_suggest', {
    viewer: reader.viewer, target: 'terrain', focus: { anchor: 1, zoom: 'near', column: 52, row: 32 },
    caption: 'Compare two readings at this height.'
  });
  assert(ack.result?.suggested && !ack.state);
  assert.deepEqual(await draft.evaluate(field => [field === document.activeElement,field.selectionStart,field.selectionEnd]), [true,3,9]);
  assert.equal(await main.locator('[data-suggested]').count(), 0);
  assert(!JSON.stringify(await cli('state','--viewer',reader.viewer)).includes('draft-held-in-one-tab'));
  await draft.blur();
  await guest.keyboard.press('m');
  await guest.locator('#buildingMap .bu-suggestion-go, #buildingFlat:visible .bu-suggestion-go').first().click();
  assert.equal((await reader.state()).terrain.column, 52);
  await guest.locator('#routeQuit').click();
  await reader.visit('brief');
  assert.equal(await draft.inputValue(), 'draft-held-in-one-tab');
  await draft.fill('');

  // Save in reverse order, since the newest notebook entry appears first.
  for (const [id, citation] of [['oai-003-scope','oai-003-paper'], ['finite-not-proof','mpmath-doc']]) {
    await teacher.visit('claims', '--claim', 'claim:' + id, '--citation', 'src:' + citation);
    assert.equal((await teacher.state()).citation, 'src:' + citation);
    await main.locator('#claimSave').click();
  }
  for (const col of [52, 32]) {
    await teacher.visit('terrain','--anchor','1','--zoom','near','--column',String(col),'--row','32');
    assert.equal((await teacher.state()).terrain.column, col);
    await main.locator('#terrainSave').click();
  }
  await teacher.visit('journal');
  const notes = main.locator('#buildingContent input[id^=material-d-]');
  assert.equal(await notes.count(),4);
  for (let i = 0; i < 4; i++) await notes.nth(i).check();
  await main.locator('#materialBuild').click();
  await main.selectOption('#materialGoal', 'study');
  await main.fill('#materialQuestion', zh
    ? '把 σ 从 0.5 移到 0.55，两次 ζ 读数能告诉我们什么？请核对 7/8 无零结果的适用范围，并说明有限样本的局限。'
    : 'Move σ from 0.5 to 0.55. What do these two readings of ζ tell us? Check the scope of the 7/8 zero-free result and the limits of finite samples.');
  const download = main.waitForEvent('download');
  await main.locator('#materialJson').click();
  const path = join(output || tmp, 'reading-notes.' + LANG_TAG + '.json');
  await (await download).saveAs(path);
  const packet = JSON.parse(await readFile(path,'utf8'));
  assert.deepEqual(packet.records.map(r => r.params.column || r.params.claim),[32,52,'claim:finite-not-proof','claim:oai-003-scope']);
  assert.equal(packet.records[0].params.t,packet.records[1].params.t);
  assert.deepEqual(packet.records.slice(0,2).map(r => r.params.sigma),[0.5,0.55]);

  // The built-in sample should reconstruct the same readings independently.
  await teacher.visit('journal', '--view', 'guest');
  await main.locator('#guestDemo').click();
  for (const [index, record] of packet.records.entries()) {
    await main.selectOption('#projectionIndex', String(index));
    assert.equal(await main.locator('#projectionHeading').innerText(),record.title.replace(/\s+/g,' '));
    await main.locator('#projectionReveal').click();
    assert.equal(await main.locator('#buildingProjection .bu-screen-body').textContent(),record.summary);
  }
  const print = main.waitForEvent('download');
  await main.locator('#projectionHandout').click();
  const handout = join(output || tmp, 'handout.' + LANG_TAG + '.html');
  await (await print).saveAs(handout);
  const printText = await readFile(handout, 'utf8');
  assert.equal(printText.split('data:image/png;base64,').length - 1,2);
  assert(!printText.includes('<script'));
  await main.locator('#projectionClose').click();
  await main.selectOption('#guestIndex','3');
  await main.locator('#guestCitation').click();
  assert.equal((await teacher.state()).citation, 'src:oai-003-paper');
  await teacher.visit('journal');

  await reader.visit('journal', '--view', 'guest');
  const chooser = guest.waitForEvent('filechooser');
  await guest.locator('#guestBrowse').click();
  const dialog = await chooser;
  // A live page update while choosing a file must not detach its input.
  await reader.visit('journal', '--view', 'guest');
  await dialog.setFiles(path);
  await guest.locator('#guestShow').waitFor();
  assert.equal((await reader.state()).notes,0);
  assert.equal(await guest.locator('#guestFile').evaluate(node => node.files.length),0);
  await guest.selectOption('#guestIndex','1');
  await guest.locator('#guestLab').click();
  assert.equal((await reader.state()).terrain.column,52);
  await reader.visit('journal');
  await guest.locator('#guestShow').click();
  await guest.locator('#projectionReveal').click();
  assert.equal(await guest.locator('#buildingProjection canvas').count(),1);
  await guest.locator('#projectionNotes').click();
  const followup = 'Which precision would you use to repeat the second reading?';
  await guest.fill('#projectionQuestion',followup);
  await guest.locator('#projectionDraft').click();
  const body = await draft.inputValue();
  assert(body.includes(followup) && body.includes('0.55') && !body.includes('oai-003'));
  assert.equal((await cli('tasks','list')).tasks.length,0);
  await guest.locator('#taskShare').click();
  const receipt = guest.locator('[data-task-id]').first();
  await receipt.waitFor();
  const task = await receipt.getAttribute('data-task-id');
  assert.equal((await agent.callTool('research_tasks', { op:'read', id:task })).task.text,body);
  const { card } = await cli('pin','--kind','check','--title','Local test receipt','--task',task,
    '--summary','Transport check only. No calculation was run.');
  assert.deepEqual((await cli('tasks','read',task)).task.cardIds,[card.id]);
  await guest.getByRole('button',{name:zh ? '撤回' : 'Withdraw',exact:true}).click();
  await guest.getByRole('button',{name:zh ? '删除共享文件' : 'Delete shared file',exact:true}).click();
  await receipt.waitFor({state:'detached'});
  assert.equal((await cli('tasks','list')).tasks.length,0);
  assert.equal((await cli('board-cards','list')).cards[0].taskId,task);
  assert.equal((await teacher.state()).notes,4);
  assert.deepEqual(failures,[]);
  console.log(JSON.stringify({engine: ENGINE, browser:browser.version(), language:LANG_TAG,
    htmlSha256:createHash('sha256').update(html).digest('hex'), slides:packet.records.length,
    references:packet.references.length, external:failures.length, status:'passed'}));
} finally {
  await Promise.allSettled([browser?.close(),agent?.close()]);
  await server?.close();
  await rm(tmp, { recursive:true, force:true });
}
