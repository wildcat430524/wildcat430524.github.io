const root = document.documentElement;
const languageButton = document.querySelector('.language');
const dialog = document.querySelector('dialog');
const projects = document.querySelector('.projects');
const views = document.querySelectorAll('[data-mode]');
const originalTitle = document.title;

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
  document.title = english ? 'LSJ · Open-source learning tools' : originalTitle;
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

// The original links remain usable with JavaScript disabled or a modifier key.
for (const link of projects.querySelectorAll('h3 a')) {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const details = link.closest('article').querySelector('template').content.cloneNode(true);
    translate(details, root.lang === 'en');
    const screenshot = details.querySelector('img');
    const fullSize = document.createElement('a');
    fullSize.href = screenshot.src;
    fullSize.target = '_blank';
    fullSize.rel = 'noopener';
    screenshot.replaceWith(fullSize);
    fullSize.append(screenshot);
    dialog.querySelector('.description').replaceChildren(details);
    dialog.querySelector('h2').textContent = link.textContent;
    dialog.querySelector('.source').href = link.href;
    dialog.querySelector('.release').href = link.href + '/releases';
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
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
  for (const link of navigation) {
    if (link.hash === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', markSection, {passive: true});
window.addEventListener('resize', markSection);
markSection();
