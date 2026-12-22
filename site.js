const root = document.documentElement;
const languageButton = document.querySelector('.language');
const dialog = document.querySelector('#project');
const viewer = document.querySelector('#lightbox');
const themeButton = document.querySelector('.theme');
const sundial = document.querySelector('.sundial');
const header = document.querySelector('header');
const projects = document.querySelector('.projects');
const views = document.querySelectorAll('[data-mode]');
const originalTitle = document.title;
const portraitCoast = matchMedia('(max-width: 730px) and (orientation: portrait), (max-width: 479px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = document.querySelectorAll('[data-scene]');
// iOS shows the CSS press feedback (:active) only once the page listens for touches.
document.addEventListener('touchstart', () => {}, {passive: true});
const artwork = (name, night) => 'assets/' + name + (night ? '-night' : '') + '.webp' + (name === 'classroom' ? '?v=3' : '');
const coastArtwork = (night, mobile = false) =>
  'assets/work-' + (night ? 'night' : 'day') + (mobile ? '-mobile' : '') + (night ? '-v2' : '') + '.webp';
const souvenir = document.querySelector('.souvenir');
// On a local file URL Chrome opens the image instead of downloading it.
if (location.protocol === 'file:') {
  souvenir.removeAttribute('download');
  souvenir.target = '_blank';
  souvenir.rel = 'noopener';
  souvenir.querySelector('use').setAttribute('href', '#external');
  const label = souvenir.querySelector('span');
  label.textContent = '查看明信片';
  label.dataset.en = 'View postcard';
}

// A closed curve through 64 points: a circle when petals is 0, a four-lobed garden window when 1.
function flower(x, y, radius, petals, outside = false) {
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
  if (outside) {
    const edge = `M-2 -2H${innerWidth + 2}V${innerHeight + 2}H-2Z`;
    return 'path(evenodd,"' + edge + path + 'Z")';
  }
  return 'path("' + path + 'Z")';
}

// The new theme opens from the button: a small sun or moon that blooms into a window and fills the page.
function bloom(origin) {
  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // Two matching apertures briefly uncover the gold leaf between both prints.
  for (const outside of [false, true]) {
    const ring = outside ? 1.045 : 1;
    root.animate({
      clipPath: [[1,0], [box.width * .43,0], [reach * .34,1], [reach * 1.5,1]]
        .map(([r, petals]) => flower(x, y, r * ring, petals, outside)),
      offset: [0, .22, .49, 1],
      easing: ['cubic-bezier(.2,.8,.3,1)', 'cubic-bezier(.5,0,.5,1)', 'cubic-bezier(.55,0,.3,1)']
    }, {duration: 970, fill: 'both', pseudoElement: outside ? '::view-transition-old(root)' : '::view-transition-new(root)'});
  }
}

// While the kitten is asleep the browser's lazy-loading margin can reach
// past the projects. Give the opening art the connection first. Warm the
// classroom on wake/skip, or immediately if the viewport reaches it.
const classroom = document.querySelector('[data-scene="classroom"]');
let deferClassroom = root.dataset.opening === 'pending' && 'IntersectionObserver' in window;
if (deferClassroom) {
  function loadClassroom() {
    deferClassroom = false;
    nearby.disconnect();
    opening.disconnect();
    classroom.src = artwork('classroom', root.hasAttribute('data-night'));
  }
  const nearby = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) loadClassroom();
  }, {rootMargin: '160px 0px'});
  const opening = new MutationObserver(() => {
    if (!['pending','sleeping'].includes(root.dataset.opening)) loadClassroom();
  });
  nearby.observe(classroom);
  opening.observe(root, {attributes: true, attributeFilter: ['data-opening']});
}

function syncTheme() {
  const night = root.hasAttribute('data-night');
  themeButton.setAttribute('aria-pressed', String(night));
  requestAnimationFrame(() => {
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--sky').trim();
  });
  for (const scene of scenes) {
    if (scene !== classroom || !deferClassroom) scene.src = artwork(scene.dataset.scene, night);
  }
  souvenir.href = artwork('homeward', night);
}

syncTheme();
sundial.hidden = false;
sundial.addEventListener('click', switchTheme);
themeButton.addEventListener('click', switchTheme);
async function switchTheme(event) {
  if (themeButton.hasAttribute('aria-busy')) return;
  const origin = event.currentTarget;
  const night = !root.hasAttribute('data-night');
  const mobile = portraitCoast.matches;
  const visible = part => {
    const rect = part.getBoundingClientRect();
    return rect.top < innerHeight && rect.bottom > 0;
  };
  const sources = [...scenes].filter(visible).map(scene => artwork(scene.dataset.scene, night));
  if (visible(document.querySelector('.hero'))) sources.push(coastArtwork(night, mobile));
  // Stamps and brushwork change with the paper, so have the other set ready too.
  for (const [part, name] of [
    ['.hero', mobile ? 'edge-hero-mobile' : 'edge-hero'], ['.projects', 'prints'],
    ['#lesson', 'edge-brush'], ['.homeward', 'edge-brush'], ['.homeward', 'edge-homeward']
  ]) {
    if (visible(document.querySelector(part))) sources.push(artwork(name, night));
  }
  themeButton.setAttribute('aria-busy', 'true');
  const apply = () => {
    root.toggleAttribute('data-night', night);
    syncTheme();
    try {
      localStorage.setItem('lsj-night', String(night));
    } catch { /* Theme still works in private browsing. */ }
  };
  try {
    await Promise.all(sources.map(src => {
      const image = new Image();
      image.src = src;
      return image.decode();
    }));
    score.play(night ? [81, 76, 74, 66] : [62, 69, 76, 81], .13, .71);
    if (document.startViewTransition && !still.matches) {
      root.dataset.window = '';
      const transition = document.startViewTransition(apply);
      await transition.ready;
      bloom(origin);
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
}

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
  document.dispatchEvent(new Event('portfolio-language'));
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
  const swap = () => {
    // Translated captions can add several lines above the current exercise.
    const anchor = document.querySelector(document.querySelector('nav [aria-current]').hash);
    const before = anchor.getBoundingClientRect().top;
    setLanguage(root.lang !== 'en');
    const shift = anchor.getBoundingClientRect().top - before;
    if (shift) window.scrollBy({top: shift, behavior: 'instant'});
    updatePreference('lang', root.lang === 'en' ? 'en' : '');
  };
  // The words dissolve into the other language in place. A theme change keeps its own window.
  if (!document.startViewTransition || still.matches || root.hasAttribute('data-window')) return swap();
  root.dataset.retype = '';
  document.startViewTransition(swap).finished.finally(() => delete root.dataset.retype);
});
for (const button of views) {
  button.addEventListener('click', () => {
    if (button.dataset.mode === projects.dataset.layout) return;
    const prints = [...projects.querySelectorAll('.art')];
    const before = prints.map(art => art.getBoundingClientRect());
    setLayout(button.dataset.mode);
    updatePreference('view', button.dataset.mode === 'list' ? 'list' : '');
    if (still.matches) return;
    score.play([74, 76], .066, .22);
    const after = prints.map(art => art.getBoundingClientRect());
    prints.forEach((art, i) => {
      const a = before[i], b = after[i];
      const start = `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.width / b.width})`;
      art.animate([{transform: start}, {transform: 'none'}], {
        duration: 520, delay: 42 * i, fill: 'backwards',
        easing: 'cubic-bezier(.22,.74,.18,1)'
      });
      // The stamps glide; the words are set again in their new places as they land.
      for (const words of art.parentElement.querySelectorAll(':scope > :is(h3, p, .type, .next)')) {
        words.animate({opacity: [0, 1], translate: ['0 6px', '0 0']}, {
          duration: 380, delay: 160 + 42 * i, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)'
        });
      }
    });
  });
}

// Tip the paper towards the pointer. Keep the hit target and FLIP layout steady.
for (const article of projects.children) {
  const art = article.querySelector('.art');
  article.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || still.matches || projects.dataset.layout !== 'grid') return;
    const rect = art.getBoundingClientRect();
    const u = (event.clientX - rect.left) / rect.width;
    const v = Math.min(1, (event.clientY - rect.top) / rect.height);
    art.style.setProperty('--pitch-x', (v - .5) * -12 + 'deg');
    art.style.setProperty('--pitch-y', (u - .5) * 14 + 'deg');
  });
  article.addEventListener('pointerleave', () => {
    art.style.removeProperty('--pitch-x');
    art.style.removeProperty('--pitch-y');
  });
}

const preview = dialog.querySelector('.preview');
const zoom = viewer.querySelector('.zoom');
const sheet = dialog.querySelector('.sheet');
const content = sheet.querySelector('.project-content');
const charm = dialog.querySelector('.charm');
const postage = dialog.querySelector('.postage');
const links = [...projects.querySelectorAll('h3 a')];
let gallery = [];
let current = 0;
let drawn = null;

// Reserve the tallest text rows at the current width, including translated
// captions. Only measure when the paper opens or resizes, never on paging.
function sizeProjectText() {
  if (!dialog.open) return;
  const samples = document.createElement('div');
  samples.className = 'text-measure';
  samples.inert = true;
  for (const link of links) {
    const details = link.closest('article').querySelector('template').content;
    const title = document.createElement('h2');
    title.textContent = link.textContent;
    const description = document.createElement('div');
    description.className = 'description';
    description.append(details.querySelector('p').cloneNode(true));
    translate(description, root.lang === 'en');
    samples.append(title, description);
    for (const image of details.querySelectorAll('img')) {
      const caption = content.querySelector('figcaption').cloneNode(true);
      caption.style.removeProperty('min-height');
      caption.querySelector('.caption').textContent = root.lang === 'en' ? image.dataset.enAlt : image.alt;
      samples.append(caption);
    }
  }
  content.append(samples);
  for (const selector of ['h2', '.description', 'figcaption']) {
    const heights = [...samples.querySelectorAll(selector)].map(row => row.offsetHeight);
    content.querySelector(selector).style.minHeight = Math.max(...heights) + 1 + 'px';
  }
  samples.remove();
}
if ('ResizeObserver' in window) new ResizeObserver(sizeProjectText).observe(sheet);
else window.addEventListener('resize', sizeProjectText);
document.fonts.ready.then(sizeProjectText);

function showImage(index) {
  if (index !== current) score.play([index > current ? 81 : 76], .06, .19);
  const step = Math.sign(index - current);
  current = (index + gallery.length) % gallery.length;
  const image = gallery[current];
  preview.querySelector(':scope > img')?.remove();
  preview.append(image);
  dialog.querySelector('.caption').textContent = image.alt;
  dialog.querySelector('.page').textContent = (current + 1) + ' / ' + gallery.length;
  if (viewer.open) {
    zoom.setAttribute('aria-pressed', 'false');
    const copy = image.cloneNode();
    zoom.replaceChildren(copy);
    // In the viewer the next picture slides in from the side it was asked for.
    if (step && !still.matches) {
      copy.animate({opacity: [0, 1], translate: [step * 28 + 'px 0', '0 0']},
        {duration: 360, easing: 'cubic-bezier(.2,.7,.2,1)'});
    }
  }
}

// The chosen card's art flies up to the bow, shrinking into the stamp that hangs from the thread.
function fly(art) {
  const from = art.getBoundingClientRect();
  if (!from.width || from.bottom < 0 || from.top > innerHeight) return;
  const box = dialog.getBoundingClientRect();
  const pivotX = box.left + charm.offsetLeft + charm.offsetWidth / 2;
  const pivotY = box.top + charm.offsetTop;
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
    const tilt = swing * (14 * Math.sin(Math.PI * t) * u - 7 * t * t);
    frames.push({transform: `translate(${x}px, ${y}px) scale(${end ** t}) rotate(${tilt}deg)`});
  }
  dialog.style.setProperty('--swing', swing);
  dialog.append(ghost);
  dialog.classList.add('flying');
  const animation = ghost.animate(frames, {
    duration: 480,
    easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both'
  });
  animation.finished.then(() => {
    if (!ghost.isConnected) return;
    ghost.remove();
    dialog.classList.remove('flying');
  }, () => ghost.remove());
}

function clearFlight() {
  dialog.querySelector('.flight')?.remove();
  dialog.classList.remove('flying');
}

// The way out runs backwards: the thread lifts the paper, the picture folds
// back into its stamp, and then the paw print lands on it.
let folding = [];

function closeProject() {
  if (!dialog.open || folding.length) return;
  score.play([74, 69], .07, .27);
  const box = drawn.querySelector('.art').getBoundingClientRect();
  if (still.matches || !box.width || box.bottom < 0 || box.top > innerHeight) {
    dialog.close();
    return;
  }
  const hang = dialog.querySelector('.hang');
  const leave = (layer, frames, duration, easing) => {
    if (layer) folding.push(layer.animate(frames, {duration, easing, fill: 'forwards'}));
  };
  clearFlight();
  drawn.classList.remove('drawn');
  leave(hang, {translate: `0 ${-20 - hang.getBoundingClientRect().bottom}px`}, 320, 'cubic-bezier(.55,-.12,.9,.6)');
  for (const layer of [postage, dialog.querySelector(':scope > .paw')]) leave(layer, {opacity: 0}, 130, 'ease-out');
  leave(seascape.lastElementChild, {opacity: 0}, 280, 'ease-in');
  leave(seascape, {clipPath: ['inset(0px 0px 0px 0px round 0px)', around(box)], opacity: [1, 1, 1, 0]}, 460, 'cubic-bezier(.55,.05,.25,1)');
  folding.at(-1).finished.then(() => dialog.close(), () => {});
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
  if (postage.contains(event.target) && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    const step = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1;
    const index = [...postage.children].indexOf(event.target);
    const next = postage.children[(index + step + links.length) % links.length];
    next.focus({preventScroll: true});
    next.click();
    return;
  }
  if (zoom.getAttribute('aria-pressed') === 'true' && viewer.open) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showImage(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

// The screenshot on the sheet and the one in the viewer are the same picture:
// it grows out of the page when opened and settles back into its place on close.
function fitted(image) {
  const box = image.getBoundingClientRect();
  const ratio = image.naturalWidth / image.naturalHeight ||
    image.getAttribute('width') / image.getAttribute('height');
  const width = Math.min(box.width, box.height * ratio);
  const height = width / ratio;
  return {x: box.left + (box.width - width) / 2, y: box.top + (box.height - height) / 2, width};
}
const between = (from, to) =>
  `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})`;
let viewing = [];

preview.addEventListener('click', () => {
  score.play([74, 81], .065, .15);
  const from = fitted(preview.querySelector(':scope > img'));
  zoom.setAttribute('aria-pressed', 'false');
  zoom.replaceChildren(gallery[current].cloneNode());
  viewer.showModal();
  if (still.matches) return;
  const image = zoom.querySelector('img');
  const settle = 'cubic-bezier(.2,.7,.2,1)';
  image.animate({transformOrigin: ['0 0', '0 0'], transform: [between(from, fitted(image)), 'none']},
    {duration: 460, easing: settle});
  viewer.animate({backgroundColor: ['transparent', getComputedStyle(viewer).backgroundColor]},
    {duration: 320, easing: 'ease-out'});
  viewer.animate({opacity: [0, 1]}, {duration: 320, easing: 'ease-out', pseudoElement: '::backdrop'});
  viewer.querySelector('.close').animate({opacity: [0, 1], scale: [.8, 1]},
    {duration: 300, delay: 160, easing: settle, fill: 'backwards'});
});

function closeViewer() {
  if (!viewer.open || viewer.classList.contains('leaving')) return;
  score.play([81, 74], .065, .12);
  const image = zoom.querySelector('img');
  const source = preview.querySelector(':scope > img');
  if (still.matches || !image) return viewer.close();
  viewer.classList.add('leaving');
  const options = {duration: 320, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards'};
  viewing = [
    viewer.animate({backgroundColor: [getComputedStyle(viewer).backgroundColor, 'transparent']}, options),
    viewer.animate({opacity: [1, 0]}, {...options, pseudoElement: '::backdrop'}),
    viewer.querySelector('.close').animate({opacity: [1, 0]}, {...options, duration: 160}),
    // At full resolution the picture simply fades; fitted, it returns to the sheet.
    zoom.getAttribute('aria-pressed') === 'true' || !source
      ? image.animate({opacity: [1, 0]}, options)
      : image.animate({transformOrigin: ['0 0', '0 0'], transform: ['none', between(fitted(source), fitted(image))]}, options)
  ];
  Promise.all(viewing.map(motion => motion.finished)).then(() => viewer.close(), () => {});
}

zoom.addEventListener('click', event => {
  const image = zoom.querySelector('img');
  const rect = image.getBoundingClientRect();
  const x = event.detail ? (event.clientX - rect.left) / rect.width : .5;
  const y = event.detail ? (event.clientY - rect.top) / rect.height : .5;
  zoom.setAttribute('aria-pressed', String(zoom.getAttribute('aria-pressed') !== 'true'));
  viewer.scrollLeft = image.offsetLeft + image.offsetWidth * x - viewer.clientWidth / 2;
  viewer.scrollTop = image.offsetTop + image.offsetHeight * y - viewer.clientHeight / 2;
});

// Each project opens inside its own stamp. The sky is a flat colour; the painted foreground
// and the one figure that comes out from behind the paper are fetched when they are needed.
const seascape = dialog.querySelector('.seascape');
const roomy = window.matchMedia('(min-width: 1041px) and (min-height: 491px)');
const scenery = new Map();
let staging = 0;

function loadScene(id) {
  const night = root.hasAttribute('data-night');
  const layers = !roomy.matches ? ['scene'] : id === 'desk' ? ['actor', 'scene', 'paw'] : ['actor', 'scene'];
  const key = [id, night, ...layers].join();
  if (!scenery.has(key)) {
    const images = layers.map(layer => {
      const image = new Image();
      image.className = layer;
      image.alt = '';
      image.src = artwork(layer + '-' + id, night);
      return image;
    });
    scenery.set(key, {images, ready: Promise.all(images.map(image => image.decode().catch(() => {})))});
  }
  return scenery.get(key);
}

function setScene(article, switching) {
  const {images, ready} = loadScene(article.id);
  const asked = performance.now();
  const turn = ++staging;
  dialog.querySelector(':scope > .paw')?.remove();
  ready.then(() => {
    if (turn !== staging) return;
    const past = [...seascape.children];
    const stage = document.createElement('div');
    stage.className = 'stage ' + article.id;
    stage.style.setProperty('--wait', switching ? '.12s' : '.38s');
    for (const image of images) {
      image.style.setProperty('--wait', switching ? '.12s' : '.38s');
      (image.className === 'paw' ? dialog : stage).append(image);
    }
    seascape.append(stage);
    const settle = () => { for (const layer of past) layer.remove(); };
    // Only a scene that replaces another, or arrives late, has to fade in.
    if (still.matches || !past.length && performance.now() - asked < 90) return settle();
    stage.animate({opacity: [0, 1]}, {duration: 420, easing: 'ease-out'}).finished.then(settle, settle);
  });
  if (switching || still.matches) return;
  // The picture on the stamp widens until it fills the window.
  const box = article.querySelector('.art').getBoundingClientRect();
  if (box.width && box.bottom > 0 && box.top < innerHeight) {
    seascape.animate({clipPath: [around(box), 'inset(0px 0px 0px 0px round 0px)']}, {duration: 620, easing: 'cubic-bezier(.55,.05,.2,1)'});
  } else {
    seascape.animate({opacity: [0, 1]}, {duration: 420, easing: 'ease-out'});
  }
}

// The part of the window that a stamp covers.
function around(box) {
  const sides = [box.top, seascape.clientWidth - box.right, seascape.clientHeight - box.bottom, box.left];
  return `inset(${sides.map(side => Math.max(0, side) + 'px').join(' ')} round 3px)`;
}
for (const link of links) {
  const article = link.closest('article');
  article.addEventListener('pointerenter', () => loadScene(article.id), {passive: true});
  link.addEventListener('focus', () => loadScene(article.id));
}
roomy.addEventListener('change', () => { if (dialog.open) setScene(drawn, true); });

function selectProject(link) {
  const article = link.closest('article');
  if (drawn === article) return;
  const switching = dialog.open;
  const index = links.indexOf(link);
  clearFlight();
  if (drawn) postmark(drawn);
  drawn?.classList.remove('drawn');
  drawn = article;
  article.classList.add('drawn');
  const details = article.querySelector('template').content.cloneNode(true);
  translate(details, root.lang === 'en');
  gallery = [...details.querySelectorAll('img')];
  dialog.dataset.project = article.id;
  setScene(article, switching);
  for (const tab of postage.children) tab.setAttribute('aria-pressed', String(tab.dataset.project === article.id));
  current = 0;
  showImage(0);
  dialog.querySelector('.description').replaceChildren(details.querySelector('p'));
  dialog.querySelector('.title').textContent = link.textContent;
  dialog.querySelector('.source').href = link.href;
  dialog.querySelector('.release').href = link.href + '/releases';
  if (!switching) {
    dialog.showModal();
    sizeProjectText();
  }
  sheet.scrollTop = 0;
  score.play([[62,69], [66,74], [67,76], [69,81]][index], .065, .36);
  if (still.matches) return;
  if (switching) {
    for (const motion of dialog.querySelector('.hang').getAnimations()) motion.finish();
    for (const motion of content.getAnimations()) motion.cancel();
    content.animate({opacity: [0, 1]}, {duration: 180, easing: 'ease-out'});
    for (const motion of charm.getAnimations()) {
      if (motion.animationName === 'swing') motion.currentTime = 480;
      if (motion.animationName === 'sway') motion.currentTime = 0;
    }
  } else {
    fly(article.querySelector('.art'));
  }
}

// The notes and the About card open the same gallery without scrolling back to the stamps.
for (const reference of document.querySelectorAll('.story a, .traits a')) {
  const link = document.querySelector(reference.hash + ' h3 a');
  reference.href = link.href;
  reference.setAttribute('aria-haspopup', 'dialog');
  reference.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectProject(link);
  });
}

// Both the gallery tabs and the original links refer to the same four templates.
for (const link of links) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.dataset.project = link.closest('article').id;
  tab.setAttribute('aria-label', link.textContent);
  tab.title = link.textContent;
  tab.addEventListener('click', () => selectProject(link));
  tab.addEventListener('pointerenter', () => loadScene(tab.dataset.project), {passive: true});
  postage.append(tab);
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectProject(link);
  });
}
dialog.querySelector('.close').addEventListener('click', closeProject);
viewer.querySelector('.close').addEventListener('click', closeViewer);
viewer.addEventListener('cancel', event => {
  event.preventDefault();
  closeViewer();
});
viewer.addEventListener('close', () => {
  for (const motion of viewing) motion.cancel();
  viewing = [];
  viewer.classList.remove('leaving');
  zoom.replaceChildren();
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) closeProject();
});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeProject();
});
// The mark belongs to the paper on this page. A new visit starts with fresh stamps.
function postmark(article) {
  if (article.querySelector('.postmark')) return;
  const impression = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  impression.setAttribute('aria-hidden', 'true');
  impression.classList.add('postmark');
  impression.innerHTML = '<use href="#paw-postmark"/>';
  article.querySelector('.art').append(impression);
}
dialog.addEventListener('close', () => {
  staging++;
  for (const motion of folding) motion.cancel();
  folding = [];
  seascape.replaceChildren();
  dialog.querySelector(':scope > .paw')?.remove();
  clearFlight();
  if (drawn) postmark(drawn);
  drawn?.classList.remove('drawn');
  drawn = null;
});

// The wheel and the graph share an angle. Move only the hinges around the rim
// so each suspended cabin stays upright. Without script the full cycle is visible.
function setupFerrisWheel() {
  const sketch = document.querySelector('.sketch.diagram');
  const controls = sketch.querySelector('.wheel-controls');
  const button = controls.querySelector('button');
  const slider = controls.querySelector('input');
  const angle = controls.querySelector('.wheel-angle');
  const rim = sketch.querySelector('.wheel-rim');
  const cabins = [...sketch.querySelectorAll('.wheel-cabs use')];
  const trace = sketch.querySelector('#traced rect');
  const guide = sketch.querySelector('.height-guide');
  const thread = guide.querySelector('path');
  const pen = guide.querySelector('circle:last-child');
  let frame = 0;
  let startedAt;

  function draw(degrees) {
    const phase = degrees * Math.PI / 180;
    rim.setAttribute('transform', 'rotate(' + -degrees + ')');
    cabins.forEach((cabin, i) => {
      const a = i * Math.PI * 2 / cabins.length - phase;
      cabin.setAttribute('x', 91 * Math.cos(a));
      cabin.setAttribute('y', 91 * Math.sin(a));
    });
    // The cabin centre sits 13 units below the hinge at (148, 147).
    const dx = 91 * Math.cos(phase) - 91;
    const dy = -91 * Math.sin(phase);
    const width = degrees / 360 * 264;
    guide.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
    thread.setAttribute('d', 'M260 160H' + (333 + width - dx));
    pen.setAttribute('cx', 333 + width - dx);
    trace.setAttribute('width', width + 3);
    slider.value = Math.round(degrees);
    slider.style.setProperty('--turn', degrees / 3.6 + '%');
    angle.textContent = slider.value + '°';
    slider.setAttribute('aria-valuetext', angle.textContent);
  }

  function updateButton() {
    const replay = slider.valueAsNumber === 360;
    button.dataset.action = frame ? 'pause' : replay ? 'replay' : 'start';
    const labels = frame ? ['暂停', 'Pause'] : replay ? ['再转一圈', 'Replay one turn'] : ['播放', 'Play'];
    button.setAttribute('aria-label', labels[root.lang === 'en' ? 1 : 0]);
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    updateButton();
  }

  function tick(now) {
    const degrees = Math.max(0, Math.min(360, (now - startedAt) * .06));
    draw(degrees);
    if (degrees < 360) frame = requestAnimationFrame(tick);
    else pause();
  }

  function play() {
    const start = slider.valueAsNumber % 360;
    draw(start);
    startedAt = performance.now() - start / .06;
    frame = requestAnimationFrame(tick);
    updateButton();
  }

  let firstView;
  if ('IntersectionObserver' in window && !still.matches) {
    firstView = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .5) return;
      firstView.disconnect();
      if (!still.matches) play();
    }, {threshold: .5});
    firstView.observe(sketch);
  }
  button.addEventListener('click', () => {
    firstView?.disconnect();
    if (frame) pause();
    else play();
  });
  slider.addEventListener('input', () => {
    firstView?.disconnect();
    pause();
    draw(slider.valueAsNumber);
  });
  document.addEventListener('portfolio-language', updateButton);
  still.addEventListener('change', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  draw(360);
  updateButton();
  controls.hidden = false;
}
setupFerrisWheel();

// Sections come in as they scroll into view. Without this script everything is simply visible.
if ('IntersectionObserver' in window && !still.matches) {
  const reveal = new IntersectionObserver(entries => {
    let order = 0, stamp = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const delay = entry.target.matches('.projects article') ? stamp++ * .15 : order++ * .09;
      entry.target.style.setProperty('--delay', delay + 's');
      entry.target.classList.add('shown');
      reveal.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -8% 0px'});
  root.dataset.reveal = '';
  // The fixed opening covers the page without changing intersections.
  // Start measuring only when the stamps can actually be seen.
  function startReveals() {
    if (root.hasAttribute('data-opening')) return;
    opening.disconnect();
    for (const item of document.querySelectorAll('section h2, .projects article, .books, .bio, .sketch, .story, #lesson .container')) reveal.observe(item);
  }
  const opening = new MutationObserver(startReveals);
  opening.observe(root, {attributes: true, attributeFilter: ['data-opening']});
  startReveals();
  still.addEventListener('change', () => {
    opening.disconnect();
    reveal.disconnect();
    delete root.dataset.reveal;
  }, {once: true});
}

const navigation = document.querySelectorAll('nav a');
const sections = [...navigation].slice(1).map(link => document.querySelector(link.hash));

// One stroke of ink glides along the menu as the page moves from section to section.
const menu = document.querySelector('nav');
const ink = document.createElement('i');
ink.className = 'ink';
ink.setAttribute('aria-hidden', 'true');
menu.append(ink);
menu.classList.add('inked');
let inkSpot, inkSettled = false;
function placeInk() {
  const link = menu.querySelector('[aria-current]');
  const width = link?.offsetWidth || 0;
  const spot = width && link.offsetLeft + ' ' + width;
  if (spot === inkSpot) return;
  // Jump into place on the first paint and when a hidden link comes back; glide otherwise.
  ink.classList.toggle('glides', Boolean(inkSettled && inkSpot));
  inkSpot = spot;
  if (!width) {
    ink.style.opacity = 0;
    return;
  }
  ink.style.translate = link.offsetLeft - 4 + 'px 0';
  ink.style.scale = (width + 8) / 100 + ' 1';
  ink.style.removeProperty('opacity');
}
// Labels change width with the language, the fonts and the breakpoints.
if ('ResizeObserver' in window) {
  const measure = new ResizeObserver(placeInk);
  for (const item of [menu, ...navigation]) measure.observe(item);
}
requestAnimationFrame(() => requestAnimationFrame(() => { inkSettled = true; }));
const destinations = {
  '#home': '.intro .plane',
  '#works': '.post-route use',
  '#lesson': '#lesson-title',
  '#notes': '#notes-title',
  '#about': '.books'
};

// Follow the document's native anchor scroll, including its real end position
// when "About" is too close to the bottom to align with the top of the viewport.
let courier;
function deliver(event) {
  if (still.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.currentTarget;
  const source = link.querySelector('.plane') || link;
  const destination = document.querySelector(destinations[link.hash]);
  if (!destination.getBoundingClientRect().width || link.hasAttribute('aria-current')) return;
  courier?.remove();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('courier');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<path/><use href="#aeroplane" x="-24" y="-18" width="48" height="36"/>';
  const trace = svg.firstChild, plane = svg.lastChild;
  document.body.append(svg);
  courier = svg;
  const start = performance.now();
  const origin = source.getBoundingClientRect();
  const x = origin.x + origin.width / 2, y = origin.y + origin.height / 2;
  const tail = [];
  score.play([62, 69, 74], .11, .55);
  function flight(now) {
    if (!svg.isConnected) return;
    const elapsed = (now - start) / 980;
    if (elapsed > 1 || dialog.open || root.hasAttribute('data-opening') || still.matches) {
      svg.remove();
      return;
    }
    const rect = destination.getBoundingClientRect();
    const endX = rect.x + rect.width * .5;
    const endY = Math.max(32, Math.min(innerHeight - 32, rect.y + rect.height * .5));
    const t = Math.min(1, Math.max(0, elapsed * 1.12));
    const u = t * t * (3 - 2 * t);
    const bend = Math.sin(u * Math.PI);
    const px = x + (endX - x) * u + bend * Math.min(innerWidth * .32, 360) * (x > innerWidth / 2 ? -1 : 1);
    const py = y + (endY - y) * u - Math.sin(u * Math.PI * 2) * Math.min(innerHeight * .14, y * .65);
    tail.push({px, py, now});
    while (tail[0].now < now - 360) tail.shift();
    trace.setAttribute('d', 'M' + tail.map(p => p.px + ',' + p.py).join('L'));
    const turn = (x > innerWidth / 2 ? -140 : 0) + Math.sin(u * Math.PI * 1.6) * 85 + 15;
    const size = .68 + bend * .83;
    plane.setAttribute('transform', `translate(${px} ${py}) rotate(${turn}) scale(${size})`);
    svg.style.opacity = Math.min(1, elapsed * 12, (1 - elapsed) * 7);
    requestAnimationFrame(flight);
  }
  requestAnimationFrame(flight);
}
for (const link of document.querySelectorAll('nav a, .intro .primary, footer a, .brand')) {
  link.addEventListener('click', deliver);
}

const entries = document.querySelector('.entries');
const path = entries.querySelector('.itinerary path');
const traveller = entries.querySelector('.traveller');
let routeLength;

// Follow the illustrated trail in page coordinates. Never intercept wheel or touch.
function traceNotes() {
  if (still.matches || !traveller.getClientRects().length) return;
  const box = entries.getBoundingClientRect();
  if (box.top > innerHeight || box.bottom < 0) return;
  routeLength ??= path.getTotalLength();
  const distance = (innerHeight * .68 - box.top) / (box.height + innerHeight * .15);
  const t = Math.max(0, Math.min(1, distance)) * routeLength;
  const point = path.getPointAtLength(t);
  const next = path.getPointAtLength(Math.min(routeLength, t + 2));
  const angle = Math.atan2((next.y - point.y) * box.height, (next.x - point.x) * box.width);
  const x = point.x / 1200 * box.width, y = point.y / 1200 * box.height;
  traveller.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${angle + .51}rad)`;
  traveller.style.opacity = Math.max(0, Math.min(distance, 1 - distance, .05) * 20);
}

let queued, currentSection;
function markSection() {
  queued = false;
  const atBottom = window.scrollY + innerHeight >= root.scrollHeight - 3;
  const active = sections.findLast(section => !section.hidden && section.getBoundingClientRect().top < innerHeight * .4);
  const current = atBottom ? '#about' : active ? '#' + active.id : '#home';
  traceNotes();
  header.classList.toggle('scrolled', scrollY > 20);
  if (current === currentSection && 'ResizeObserver' in window) return;
  currentSection = current;
  for (const link of navigation) {
    if (link.hash === current && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    if (link.hash !== current && link.hasAttribute('aria-current')) link.removeAttribute('aria-current');
  }
  placeInk();
}
function updatePosition() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(markSection);
}
window.addEventListener('scroll', updatePosition, {passive: true});
window.addEventListener('resize', updatePosition);
still.addEventListener('change', updatePosition);
if ('ResizeObserver' in window) new ResizeObserver(updatePosition).observe(document.body);
updatePosition();
