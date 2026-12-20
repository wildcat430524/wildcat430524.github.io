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
const still = matchMedia('(prefers-reduced-motion: reduce)');

// A closed curve through 64 points: a circle when petals is 0, a four-lobed garden window when 1.
function flower(x, y, radius, petals) {
  const points = [];
  for (let i = 0; i < 64; i++) {
    const angle = i / 64 * Math.PI * 2;
    const r = radius * (1 - petals * .3 * (1 - Math.abs(Math.cos(2 * angle))));
    points.push([x + r * Math.cos(angle), y + r * Math.sin(angle)]);
  }
  const at = index => points[(index + 64) % 64];
  const xy = (px, py) => px.toFixed(1) + ' ' + py.toFixed(1);
  let path = 'M' + xy(...points[0]);
  for (let i = 0; i < 64; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path += 'C' + xy(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6) + ' ' +
      xy(c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6) + ' ' + xy(...c);
  }
  return 'path("' + path + 'Z")';
}

// The new theme opens from the button: a small sun or moon that blooms into a window and fills the page.
function bloom() {
  const box = themeButton.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.animate({
    clipPath: [flower(x, y, 2, 0), flower(x, y, 24, 0), flower(x, y, reach * .4, 1), flower(x, y, reach * 1.5, 1)],
    offset: [0, .2, .5, 1],
    easing: ['cubic-bezier(.2,.8,.3,1)', 'cubic-bezier(.5,0,.5,1)', 'cubic-bezier(.55,0,.3,1)']
  }, {duration: 1100, fill: 'both', pseudoElement: '::view-transition-new(root)'});
}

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
    if (document.startViewTransition && !still.matches) {
      root.dataset.window = '';
      const transition = document.startViewTransition(apply);
      await transition.ready;
      bloom();
      await transition.finished;
    } else {
      apply();
    }
  } catch {
    apply();
  } finally {
    delete root.dataset.window;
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
const sheet = dialog.querySelector('.sheet');
const charm = dialog.querySelector('.charm');
const effects = dialog.querySelector('.fx');
// When the flying stamp reaches the bow. The CSS delays on the dialog follow this.
const landing = 480;
let gallery = [];
let current = 0;
let drawn = null;
let timers = [];
let printing = [];

// Print each screenshot like the opening painting: three colour plates slide into register.
function printImage(image, delay) {
  for (const animation of printing) animation.cancel();
  printing = [];
  preview.querySelector('.plates')?.remove();
  preview.classList.remove('printing');
  if (still.matches) return;
  const plates = document.createElement('span');
  plates.className = 'plates';
  plates.setAttribute('aria-hidden', 'true');
  for (const name of root.hasAttribute('data-night') ? ['r', 'g', 'b'] : ['y', 'm', 'c']) {
    const plate = new Image();
    plate.alt = '';
    plate.src = image.src;
    plate.style.filter = 'url(#plate-' + name + ')';
    plates.append(plate);
  }
  preview.prepend(plates);
  preview.classList.add('printing');
  const start = performance.now() + delay;
  const finish = () => {
    if (!plates.isConnected) return;
    plates.remove();
    preview.classList.remove('printing');
  };
  image.decode().catch(() => {}).then(() => {
    if (!plates.isConnected) return;
    const wait = start - performance.now();
    // A slow download is shown as soon as it arrives instead of being printed late.
    if (wait < -700) return finish();
    const unit = Math.min(1, preview.clientWidth / 600);
    const offsets = [[-7, 3], [6, -4], [1, 6]];
    // The plates ink up together, so a dark screenshot never flashes one colour;
    // only their registration settles one pass after another.
    printing = [...plates.children].map((plate, i) => {
      const [x, y] = offsets[i].map(value => value * unit);
      return plate.animate([
        {opacity: 0, transform: `translate(${x * 1.6}px, ${y * 1.6}px)`},
        {opacity: 1, transform: `translate(${x}px, ${y}px)`, offset: .26},
        {opacity: 1, transform: `translate(${-x * .16}px, ${-y * .16}px)`, offset: .5 + i * .12},
        {opacity: 1, transform: 'none'}
      ], {duration: 680, delay: Math.max(0, wait), easing: 'cubic-bezier(.3,.55,.35,1)', fill: 'backwards'});
    });
    Promise.all(printing.map(animation => animation.finished)).then(finish, () => {});
  });
}

function showImage(index, delay = 0) {
  current = (index + gallery.length) % gallery.length;
  const image = gallery[current];
  preview.querySelector(':scope > img')?.remove();
  preview.append(image);
  dialog.querySelector('.caption').textContent = image.alt;
  dialog.querySelector('.page').textContent = (current + 1) + ' / ' + gallery.length;
  if (viewer.open) {
    zoom.setAttribute('aria-pressed', 'false');
    zoom.replaceChildren(image.cloneNode());
  }
  printImage(image, delay);
}

// The chosen card's art flies up to the bow, shrinking into the stamp that hangs from the thread.
function fly(art, pivotX, pivotY) {
  const from = art.getBoundingClientRect();
  if (!from.width || from.bottom < 0 || from.top > innerHeight) return;
  const box = dialog.getBoundingClientRect();
  const inner = charm.offsetWidth - 10;
  const end = inner / from.width;
  const swing = from.left + from.width / 2 < pivotX ? 1 : -1;
  // The ghost turns around the point that becomes the top of the stamp.
  const lift = 5 / end;
  const ghost = document.createElement('i');
  ghost.className = 'flight';
  Object.assign(ghost.style, {
    left: from.left - box.left + 'px',
    top: from.top - box.top + 'px',
    width: from.width + 'px',
    height: from.height + 'px',
    borderRadius: getComputedStyle(art).borderTopLeftRadius,
    transformOrigin: `50% ${-lift}px`
  });
  const dx = pivotX - from.left - from.width / 2;
  const dy = pivotY - from.top + lift;
  const frames = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, u = 1 - t;
    // Rise first, then swing in sideways, like a slip pulled up on its thread.
    const x = 2 * u * t * dx * .45 + t * t * dx;
    const y = 2 * u * t * dy * .85 + t * t * dy;
    const tilt = swing * (14 * Math.sin(Math.PI * t) * u - 13 * t * t);
    frames.push({transform: `translate(${x}px, ${y}px) scale(${end ** t}) rotate(${tilt}deg)`});
  }
  dialog.style.setProperty('--swing', swing);
  dialog.append(ghost);
  dialog.classList.add('flying');
  ghost.animate(frames, {duration: landing, easing: 'cubic-bezier(.5,0,.3,1)'}).finished.then(() => {
    ghost.remove();
    dialog.classList.remove('flying');
  }, () => ghost.remove());
}

// When the stamp lands, a ring of mist and paper flecks bursts from the bow.
function burst() {
  const night = root.hasAttribute('data-night');
  const accent = getComputedStyle(dialog).getPropertyValue('--accent').trim();
  const colors = night ? [accent, '#ffc315', '#fff3d6'] : [accent, '#ffc315', '#e63a0e'];
  const add = (className, frames, options) => {
    const element = document.createElement('i');
    element.className = className;
    effects.append(element);
    const remove = () => element.remove();
    element.animate(frames, options).finished.then(remove, remove);
    return element;
  };
  add('mist', [
    {opacity: 0, transform: 'scale(.3) rotate(0deg)'},
    {opacity: night ? .9 : .75, transform: 'scale(.7) rotate(30deg)', offset: .3},
    {opacity: 0, transform: 'scale(1.35) rotate(75deg)'}
  ], {duration: 820, easing: 'cubic-bezier(.2,.6,.35,1)'});
  add('ripple', [
    {opacity: .95, transform: 'scale(.25)'},
    {opacity: 0, transform: 'scale(1.8)'}
  ], {duration: 560, easing: 'cubic-bezier(.15,.6,.3,1)'});
  const narrow = innerWidth < 600;
  const count = narrow ? 12 : 18;
  for (let i = 0; i < count; i++) {
    const angle = (i + Math.random() * .8) / count * Math.PI * 2;
    const reach = (narrow ? 50 : 70) + Math.random() * 110;
    const x = Math.cos(angle) * reach, y = Math.sin(angle) * reach * .75;
    const fall = 50 + Math.random() * 90;
    const spin = (Math.random() < .5 ? -1 : 1) * (200 + Math.random() * 320);
    const fleck = add(i % 4 === 3 ? 'fleck star' : 'fleck', [
      {opacity: 0, transform: 'translate(0, 0) rotate(0deg) rotateY(0deg) scale(.4)'},
      {opacity: 1, transform: `translate(${x * .55}px, ${y * .55}px) rotate(${spin * .2}deg) rotateY(90deg) scale(1)`, offset: .14},
      {opacity: 1, transform: `translate(${x}px, ${y + fall * .25}px) rotate(${spin * .55}deg) rotateY(300deg) scale(1)`, offset: .5},
      {opacity: 0, transform: `translate(${x * 1.12}px, ${y + fall}px) rotate(${spin}deg) rotateY(560deg) scale(.8)`}
    ], {duration: 1150 + Math.random() * 550, easing: 'cubic-bezier(.22,.65,.4,1)'});
    fleck.style.setProperty('--color', colors[i % colors.length]);
  }
}

function closeProject() {
  if (!dialog.open || dialog.classList.contains('leaving')) return;
  if (still.matches) return dialog.close();
  dialog.classList.add('leaving');
  timers.push(setTimeout(() => dialog.close(), 300));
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
    const article = link.closest('article');
    const details = article.querySelector('template').content.cloneNode(true);
    translate(details, root.lang === 'en');
    gallery = [...details.querySelectorAll('img')];
    dialog.dataset.project = article.id;
    dialog.style.setProperty('--swing', 1);
    showImage(0, landing + 40);
    dialog.querySelector('.description').replaceChildren(details.querySelector('p'));
    dialog.querySelector('.title').textContent = link.textContent;
    dialog.querySelector('.source').href = link.href;
    dialog.querySelector('.release').href = link.href + '/releases';
    dialog.showModal();
    sheet.scrollTop = 0;
    drawn = article;
    article.classList.add('drawn');
    if (still.matches) return;
    const box = dialog.getBoundingClientRect();
    fly(article.querySelector('.art'), box.left + charm.offsetLeft + charm.offsetWidth / 2, box.top + charm.offsetTop);
    timers.push(setTimeout(burst, landing));
  });
}
dialog.querySelector('.close').addEventListener('click', closeProject);
viewer.querySelector('.close').addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => zoom.replaceChildren());
dialog.addEventListener('click', event => {
  if (event.target === dialog) closeProject();
});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeProject();
});
dialog.addEventListener('close', () => {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  dialog.classList.remove('leaving', 'flying');
  dialog.querySelector('.flight')?.remove();
  effects.replaceChildren();
  drawn?.classList.remove('drawn');
  drawn = null;
});

// Sections come in as they scroll into view. Without this script everything is simply visible.
if ('IntersectionObserver' in window && !still.matches) {
  const reveal = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.style.setProperty('--delay', order++ * .09 + 's');
      entry.target.classList.add('shown');
      reveal.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -8% 0px'});
  for (const item of document.querySelectorAll('section h2, .projects article, .books, .bio')) reveal.observe(item);
  root.dataset.reveal = '';
}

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
