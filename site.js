const byId = id => document.getElementById(id);
const dialog = byId('prompt-dialog');
const promptText = byId('prompt');
const copyButtons = document.querySelectorAll('.copy, #copy-upgrade');
const entry = JSON.parse(byId('agent-entry').textContent);
const guide = new URL(entry.guide, location.href);
function shareLink(lang) {
  const url = new URL('./', location.href);
  url.searchParams.set('lang', lang);
  return url.href;
}
const labels = [...document.querySelectorAll('[data-zh], [data-label]')].map(element => {
  const prop = element.hasAttribute('data-label') ? 'ariaLabel' : 'textContent';
  return { element, prop, en: element[prop], zh: element.dataset.label ?? element.dataset.zh };
});
const scenes = [
  ['observatory', 'The observatory', '前沿观测厅', byId('scene').alt, '夜幕下，一座浑天仪在观测厅的拱窗前发光。'],
  ['eclipse', 'The prime staircase', '素数台阶', 'A lone figure faces a solar eclipse above a staircase rising through clouds.', '日食之下，一个人站在云海上，望向层层升起的素数台阶。'],
  ['waves', 'Waves and primes', '波与素数', 'A wave crosses the staircase beneath a row of golden lights.', '金色的灯光下，一道波穿过素数台阶。'],
  ['lamps', 'The zero lamps', '零点之灯', 'Lamps line up above a red line that runs into the distance.', '灯沿着红线排成一列，伸向远方。'],
  ['classroom', 'The classroom and the AI orb', '教室里的智能球', 'A glowing orb hovers above a single desk in front of six chalkboards.', '六块黑板前，发光的智能球悬在研究桌上方。']
];
let current = 0;
function pageLanguage() {
  const chosen = new URLSearchParams(location.search).get('lang');
  for (const tag of [chosen, ...(navigator.languages ?? []), navigator.language]) {
    if (/^zh(?:-|$)/i.test(tag)) return 'zh-CN';
    if (/^en(?:-|$)/i.test(tag)) return 'en';
  }
  return entry.default;
}
let language = pageLanguage();
let zh = language === 'zh-CN';
let resetTimer;

const video = byId('loop');
const tourDialog = byId('tour-dialog');
const tour = byId('tour');
const motion = byId('motion');
const motes = byId('motes');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduced.matches || !!navigator.connection?.saveData;
let inView = !('IntersectionObserver' in window);

// A few points of light continue drifting while the first video frames arrive.
for (let i = 0; i < 36; i++) {
  const dot = document.createElement('i');
  const depth = Math.random();
  dot.style.left = Math.random() * 100 + '%';
  dot.style.top = 28 + Math.random() * 82 + '%';
  dot.style.setProperty('--size', 1 + depth * 1.8 + 'px');
  dot.style.setProperty('--duration', 14 - depth * 8 + 's');
  dot.style.setProperty('--delay', -Math.random() * 14 + 's');
  motes.append(dot);
}

function updateMotion() {
  motion.title = motion.ariaLabel = paused
    ? (zh ? '播放动画' : 'Play animation')
    : (zh ? '暂停动画' : 'Pause animation');
  motion.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
  const play = !motion.hidden && !paused && inView && !document.hidden && !tourDialog.open;
  motes.classList.toggle('moving', play);
  if (!play) return video.pause();
  if (!video.hasAttribute('src')) video.src = scenePath('mp4');
  if (video.paused) video.play().catch(error => {
    // Switching scenes or scrolling away can interrupt a pending play().
    if (error.name === 'AbortError' || error.name === 'NotSupportedError') return;
    paused = true;
    updateMotion();
  });
}

motion.hidden = !video.canPlayType('video/mp4');
motion.addEventListener('click', () => {
  paused = !paused;
  updateMotion();
});
video.addEventListener('playing', () => video.classList.add('ready'));
video.addEventListener('error', () => {
  video.classList.remove('ready');
  motion.hidden = true;
  updateMotion();
});
reduced.addEventListener('change', () => {
  paused = reduced.matches || !!navigator.connection?.saveData;
  updateMotion();
});
document.addEventListener('visibilitychange', updateMotion);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateMotion();
  }).observe(byId('scene'));
}

function scenePath(format) {
  const name = scenes[current][0];
  return './assets/' + name + '.' + format + (name === 'classroom' ? '?orb' : '');
}

function showScene(step) {
  current = (current + step + scenes.length) % scenes.length;
  const scene = scenes[current];
  if (step) {
    video.pause();
    video.classList.remove('ready');
    video.removeAttribute('src');
    video.load();
    motion.hidden = !video.canPlayType('video/mp4');
    byId('scene').src = scenePath('webp');
  }
  byId('scene').alt = scene[zh ? 4 : 3];
  byId('scene').closest('.frame').classList.toggle('observatory', scene[0] === 'observatory');
  byId('number').textContent = '0' + (current + 1) + ' / 0' + scenes.length;
  byId('caption').textContent = scene[zh ? 2 : 1];
  updateMotion();
}

const floors = [...document.querySelectorAll('#building [role=tab]')];
function showFloor(tab) {
  for (const button of floors) {
    const active = tab === button;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    const panel = byId(button.getAttribute('aria-controls'));
    panel.hidden = !active;
    if (active) {
      const photo = panel.querySelector('img');
      photo.src = './assets/floor-' + photo.dataset.floor + '-' + language + '.webp';
    }
  }
}

for (const [index, tab] of floors.entries()) {
  tab.addEventListener('click', () => showFloor(tab));
  tab.addEventListener('keydown', event => {
    const count = floors.length;
    const next = {
      Home: 0, End: count - 1,
      ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    showFloor(floors[next]);
    floors[next].focus();
  });
}

// The recording and both subtitle tracks stay off the network until requested.
for (const button of document.querySelectorAll('[data-time]')) {
  button.addEventListener('click', () => {
    tourDialog.showModal();
    updateMotion();
    byId('tour-error').hidden = true;
    if (!tour.hasAttribute('src') || tour.error) tour.src = './assets/tour.mp4';
    for (const track of tour.querySelectorAll('track')) {
      if (!track.hasAttribute('src')) track.src = './assets/tour.' + track.srclang + '.vtt';
      track.track.mode = track.srclang === language ? 'showing' : 'disabled';
    }
    tour.currentTime = Number(button.dataset.time);
    tour.play().catch(error => {
      // Native controls remain available when the browser blocks playback.
      if (!['AbortError', 'NotAllowedError'].includes(error.name)) byId('tour-error').hidden = false;
    });
  });
}
tour.addEventListener('error', () => { byId('tour-error').hidden = false; });
tourDialog.addEventListener('close', () => {
  tour.pause();
  updateMotion();
});
tourDialog.addEventListener('click', event => {
  if (event.target !== tourDialog) return;
  const bounds = tourDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) tourDialog.close();
});

function resetCopies() {
  clearTimeout(resetTimer);
  for (const button of copyButtons) {
    button.querySelector('use').setAttribute('href', '#copy');
    button.querySelector('span').textContent = button.dataset.normal;
    button.style.minWidth = '';
  }
  byId('status').textContent = '';
  byId('manual').hidden = true;
  byId('manual-link').hidden = true;
}

function translate() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.title = zh ? '黎曼猜想.science · 临界线' : 'Riemann-Hypothesis.science — The Critical Line';
  for (const row of labels) row.element[row.prop] = zh ? row.zh : row.en;
  for (const button of copyButtons) {
    button.dataset.normal = button.querySelector('span').textContent;
  }
  document.querySelector('.invitation p').textContent = entry.invitation[language];
  // Preserve the language chosen for a direct guide link. A browser's locale
  // alone can't tell an agent which language a user speaks in a separate chat.
  const hint = new URLSearchParams(location.search).get('lang');
  guide.search = Object.hasOwn(entry.invitation, hint) ? '?lang=' + hint : '';
  for (const link of document.querySelectorAll('a[href*="agent.md"]')) link.href = guide.href;
  byId('manual-link').value = shareLink(language);
  promptText.value = setupPrompt();
  showFloor(floors.find(button => button.getAttribute('aria-selected') === 'true'));
  showScene(0);
}

function setupPrompt() {
  return zh
    ? '请阅读 ' + guide.href + '\n把「临界线」部署到我的电脑上，打开中文版，确认已连接本地教室。从开场故事开始，由我决定是否跳过。'
    : 'Read ' + guide.href + '\nSet up The Critical Line locally in English. Check the connection and play the opening story. Let me choose whether to skip it.';
}

function upgradePrompt() {
  return zh
    ? '请阅读 ' + guide.href + '\n请升级这台电脑上已安装的「临界线」。先找到原教室，核对版本并做好备份。保留原端口和我的数据。无法安全升级时请停下，不要用新建的空教室覆盖现有安装。'
    : 'Read ' + guide.href + '\nUpgrade my existing installation of The Critical Line on this computer. Locate it, check the version and back it up first. Keep the original port and all my data. If you can’t upgrade safely, stop. Never replace my classroom with an empty one.';
}

function showPrompt() {
  if (!dialog.open) dialog.showModal();
}

async function copy(event) {
  const button = event.currentTarget;
  const linkOnly = button.id === 'copy-link' || button.hasAttribute('data-link-lang');
  const text = linkOnly ? shareLink(button.dataset.linkLang ?? language)
    : button.id === 'copy-upgrade' ? upgradePrompt() : promptText.value;
  resetCopies();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (linkOnly) {
      const link = byId('manual-link');
      link.value = text;
      link.hidden = false;
      link.focus();
      link.select();
      byId('status').textContent = link.ariaLabel;
      return;
    }
    promptText.value = text;
    byId('manual').hidden = false;
    showPrompt();
    promptText.focus();
    promptText.select();
    return;
  }
  button.style.minWidth = button.offsetWidth + 'px';
  const feedback = linkOnly ? (zh ? '链接已复制' : 'Link copied') : (zh ? '已复制' : 'Copied');
  button.querySelector('use').setAttribute('href', '#check');
  button.querySelector('span').textContent = feedback;
  byId('status').textContent = feedback;
  resetTimer = setTimeout(resetCopies, 2400);
}

byId('language').addEventListener('click', () => {
  resetCopies();
  zh = !zh;
  language = zh ? 'zh-CN' : 'en';
  const url = new URL(location.href);
  url.searchParams.set('lang', language);
  history.replaceState(null, '', url);
  translate();
});
byId('prev').addEventListener('click', () => showScene(-1));
byId('next').addEventListener('click', () => showScene(1));
for (const button of copyButtons) button.addEventListener('click', copy);
for (const button of [byId('preview'), byId('inline-preview')]) button.addEventListener('click', showPrompt);
dialog.addEventListener('close', () => {
  resetCopies();
  promptText.value = setupPrompt();
});
translate();
