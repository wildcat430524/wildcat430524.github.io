const root = document.documentElement;
const languageButton = document.querySelector('.language');
const dialog = document.querySelector('#project');
const viewer = document.querySelector('#lightbox');
const themeButton = document.querySelector('.theme');
const header = document.querySelector('header');
const projects = document.querySelector('.projects');
const views = document.querySelectorAll('[data-mode]');
const originalTitle = document.title;
const portraitCoast = matchMedia('(max-width: 730px) and (orientation: portrait), (max-width: 479px)');

function syncTheme() {
  const night = root.hasAttribute('data-night');
  themeButton.setAttribute('aria-pressed', String(night));
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--sky').trim();
}

syncTheme();
themeButton.addEventListener('click', async () => {
  if (themeButton.hasAttribute('aria-busy')) return;
  const night = !root.hasAttribute('data-night');
  const mobile = portraitCoast.matches;
  const image = new Image();
  image.src = 'assets/' + (night ? 'night' : 'day') + (mobile ? '-mobile' : '') + '.webp';
  themeButton.setAttribute('aria-busy', 'true');
  const apply = () => {
    root.toggleAttribute('data-night', night);
    syncTheme();
    try {
      localStorage.setItem('lsj-night', String(night));
    } catch { /* Theme still works in private browsing. */ }
  };
  try {
    await image.decode();
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await document.startViewTransition(apply).finished;
    } else {
      apply();
    }
  } catch {
    apply();
  } finally {
    themeButton.removeAttribute('aria-busy');
  }
});

function translate(container, english) {
  for (const [selector, attribute, target] of [
    ['[data-en]', 'en', 'textContent'],
    ['[data-en-label]', 'enLabel', 'ariaLabel'],
    ['[data-en-alt]', 'enAlt', 'alt']
  ]) {
    for (const item of container.querySelectorAll(selector)) {
      item.dataset.zh ??= item[target];
      item[target] = english ? item.dataset[attribute] : item.dataset.zh;
    }
  }
}

function setLanguage(english) {
  root.lang = english ? 'en' : 'zh-CN';
  document.title = english ? 'wildcat · Open-source learning tools' : originalTitle;
  languageButton.querySelector('span').textContent = english ? '中文' : 'EN';
  languageButton.setAttribute('aria-label', english ? '切换至中文' : 'Switch to English');
  translate(document, english);
}

function setLayout(mode) {
  projects.dataset.layout = mode;
  for (const view of views) {
    view.setAttribute('aria-pressed', String(view.dataset.mode === mode));
  }
}

// Keep the display preferences in the URL so shared views work without storage.
function updatePreference(key, value) {
  if (location.protocol === 'file:') return;
  const page = new URL(location.href);
  if (value) page.searchParams.set(key, value);
  else page.searchParams.delete(key);
  history.replaceState(null, '', page);
}

function readPreferences() {
  const preferences = new URLSearchParams(location.search);
  const english = preferences.get('lang') === 'en';
  if (english !== (root.lang === 'en')) setLanguage(english);
  setLayout(preferences.get('view') === 'list' ? 'list' : 'grid');
}
readPreferences();
window.addEventListener('popstate', readPreferences);
languageButton.addEventListener('click', () => {
  setLanguage(root.lang !== 'en');
  updatePreference('lang', root.lang === 'en' ? 'en' : '');
});
for (const button of views) {
  button.addEventListener('click', () => {
    setLayout(button.dataset.mode);
    updatePreference('view', button.dataset.mode === 'list' ? 'list' : '');
  });
}

const preview = dialog.querySelector('.preview');
const zoom = viewer.querySelector('.zoom');
let gallery = [];
let current = 0;

function showImage(index) {
  current = (index + gallery.length) % gallery.length;
  const image = gallery[current];
  preview.querySelector('img')?.remove();
  preview.append(image);
  dialog.querySelector('.caption').textContent = image.alt;
  dialog.querySelector('.page').textContent = (current + 1) + ' / ' + gallery.length;
  if (viewer.open) {
    zoom.setAttribute('aria-pressed', 'false');
    zoom.replaceChildren(image.cloneNode());
  }
}

dialog.querySelector('.previous').addEventListener('click', () => showImage(current - 1));
dialog.querySelector('.next-image').addEventListener('click', () => showImage(current + 1));
// Limit swipe navigation to fitted images. At full resolution, keep native panning.
for (const surface of [preview, zoom]) {
  let start;
  surface.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  surface.addEventListener('touchend', event => {
    if (!start || surface.getAttribute('aria-pressed') === 'true') return;
    const deltaX = event.changedTouches[0].clientX - start.clientX;
    const deltaY = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(deltaX) > Math.max(45, Math.abs(deltaY) * 2)) {
      if (event.cancelable) event.preventDefault();
      showImage(current + (deltaX < 0 ? 1 : -1));
    }
    start = null;
  });
}
document.addEventListener('keydown', event => {
  if (!dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (zoom.getAttribute('aria-pressed') === 'true' && viewer.open) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showImage(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

preview.addEventListener('click', () => {
  zoom.setAttribute('aria-pressed', 'false');
  zoom.replaceChildren(gallery[current].cloneNode());
  viewer.showModal();
});
zoom.addEventListener('click', event => {
  const image = zoom.querySelector('img');
  const rect = image.getBoundingClientRect();
  const x = event.detail ? (event.clientX - rect.left) / rect.width : .5;
  const y = event.detail ? (event.clientY - rect.top) / rect.height : .5;
  zoom.setAttribute('aria-pressed', String(zoom.getAttribute('aria-pressed') !== 'true'));
  viewer.scrollLeft = image.offsetLeft + image.offsetWidth * x - viewer.clientWidth / 2;
  viewer.scrollTop = image.offsetTop + image.offsetHeight * y - viewer.clientHeight / 2;
});

// The original links remain usable with JavaScript disabled or a modifier key.
for (const link of projects.querySelectorAll('h3 a')) {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const details = link.closest('article').querySelector('template').content.cloneNode(true);
    translate(details, root.lang === 'en');
    gallery = [...details.querySelectorAll('img')];
    showImage(0);
    dialog.querySelector('.description').replaceChildren(details.querySelector('p'));
    dialog.querySelector('h2').textContent = link.textContent;
    dialog.querySelector('.source').href = link.href;
    dialog.querySelector('.release').href = link.href + '/releases';
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
for (const modal of [dialog, viewer]) {
  modal.querySelector('.close').addEventListener('click', () => modal.close());
}
viewer.addEventListener('close', () => zoom.replaceChildren());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

const navigation = document.querySelectorAll('nav a');
const works = document.querySelector('#works');
const about = document.querySelector('#about');
function markSection() {
  const atBottom = window.scrollY + innerHeight >= root.scrollHeight - 3;
  const current = atBottom || about.getBoundingClientRect().top < innerHeight * .4
    ? '#about'
    : works.getBoundingClientRect().top < innerHeight * .35 ? '#works' : '#home';
  header.classList.toggle('scrolled', scrollY > 20);
  for (const link of navigation) {
    if (link.hash === current && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    if (link.hash !== current && link.hasAttribute('aria-current')) link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', markSection, {passive: true});
window.addEventListener('resize', markSection);
markSection();
