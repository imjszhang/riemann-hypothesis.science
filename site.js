const byId = id => document.getElementById(id);
const dialog = byId('prompt-dialog');
const promptText = byId('prompt');
const guide = new URL('./agent.md', location.href);
const home = new URL('./', location.href);
const labels = [...document.querySelectorAll('[data-zh], [data-label]')].map(element => {
  const prop = element.hasAttribute('data-label') ? 'ariaLabel' : 'textContent';
  return { element, prop, en: element[prop], zh: element.dataset.label ?? element.dataset.zh };
});
const scenes = [
  ['eclipse', 'The prime staircase', '素数台阶', byId('scene').alt, '日食之下，一个人站在云海上，望向层层升起的素数台阶。'],
  ['waves', 'Waves and primes', '波与素数', 'A wave crosses the staircase beneath a row of golden lights.', '金色的灯光下，一道波穿过素数台阶。'],
  ['lamps', 'The zero lamps', '零点之灯', 'Lamps line up above a red line that runs into the distance.', '灯沿着红线排成一列，伸向远方。'],
  ['classroom', 'The classroom', '研究教室', 'Six chalkboards face rows of wooden desks.', '六块黑板前摆放着木桌。']
];
let current = 0;
function pageLanguage() {
  const chosen = new URLSearchParams(location.search).get('lang');
  for (const tag of [chosen, ...(navigator.languages ?? []), navigator.language]) {
    if (/^zh(?:-|$)/i.test(tag)) return 'zh-CN';
    if (/^en(?:-|$)/i.test(tag)) return 'en';
  }
  return 'en';
}
let language = pageLanguage();
let zh = language === 'zh-CN';
let resetTimer;

const video = byId('loop');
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
  const play = !motion.hidden && !paused && inView && !document.hidden;
  motes.classList.toggle('moving', play);
  if (!play) return video.pause();
  if (!video.hasAttribute('src')) video.src = './assets/' + scenes[current][0] + '.mp4';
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

function showScene(step) {
  current = (current + step + scenes.length) % scenes.length;
  const scene = scenes[current];
  if (step) {
    video.pause();
    video.classList.remove('ready');
    video.removeAttribute('src');
    video.load();
    motion.hidden = !video.canPlayType('video/mp4');
    byId('scene').src = './assets/' + scene[0] + '.webp';
  }
  byId('scene').alt = scene[zh ? 4 : 3];
  byId('number').textContent = '0' + (current + 1) + ' / 0' + scenes.length;
  byId('caption').textContent = scene[zh ? 2 : 1];
  updateMotion();
}

function resetCopies() {
  clearTimeout(resetTimer);
  for (const button of document.querySelectorAll('.copy')) {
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
  for (const button of document.querySelectorAll('.copy')) {
    button.dataset.normal = button.querySelector('span').textContent;
  }
  // A link carries a language hint, never permission to start setup.
  home.searchParams.set('lang', language);
  byId('manual-link').value = home.href;
  promptText.value = zh
    ? '请阅读 ' + guide.href + ' ，把「临界线」部署到我的电脑上，验证你能控制本地教室，然后用中文从第二块黑板开始，带我探索黎曼猜想。'
    : 'Read ' + guide.href + ' and set up The Critical Line on my computer. Verify you can control the local classroom, then guide me through the Riemann hypothesis in English, starting at the second board.';
  showScene(0);
}

function showPrompt() {
  if (!dialog.open) dialog.showModal();
}

async function copy(event) {
  const button = event.currentTarget;
  const linkOnly = button.id === 'copy-link';
  resetCopies();
  try {
    await navigator.clipboard.writeText(linkOnly ? home.href : promptText.value);
  } catch {
    if (linkOnly) {
      const link = byId('manual-link');
      link.hidden = false;
      link.focus();
      link.select();
      byId('status').textContent = link.ariaLabel;
      return;
    }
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
for (const button of document.querySelectorAll('.copy')) button.addEventListener('click', copy);
for (const button of [byId('preview'), byId('inline-preview')]) button.addEventListener('click', showPrompt);
dialog.addEventListener('close', () => { byId('manual').hidden = true; });
translate();
