// The souvenir is a real postcard with two sides. The painting is on the front. The back keeps
// this visit: the projects that were opened, the answers from the seaside class and the date.
(() => {
  const postcard = document.querySelector('#postcard');
  const cards = postcard.querySelector('.cards');
  const sides = [...cards.querySelectorAll('canvas')];
  const save = postcard.querySelector('.primary');
  if (!postcard.showModal || !sides[0].getContext('2d')) return;

  const upright = matchMedia('(max-width: 730px) and (orientation: portrait)');
  const local = (zh, en) => root.lang === 'en' ? en : zh;
  // Positions are in the units of the finished print. A phone gets the two sides one above the other.
  const plans = {
    wide: {
      size: [1800, 1210], density: 1.4, margin: 26,
      sides: [[46, 52, 1160, 640, -2.6], [596, 520, 1160, 640, 1.8]],
      heading: [54, 81, 31], rows: [54, 119, 495, 95, 20], fold: [595, 52, 595, 596],
      stamps: [[744, 52], [938, 52], [744, 240], [938, 240]],
      nap: [56, 480, 270], foot: [639, 1106, 597, 19]
    },
    tall: {
      size: [900, 1480], density: 1.7, margin: 20,
      sides: [[34, 40, 832, 476, -2.2], [34, 494, 832, 940, 1.3]],
      heading: [44, 334, 44], rows: [44, 362, 744, 128, 31], fold: [44, 256, 788, 256],
      stamps: [[44, 46], [236, 46], [428, 46], [620, 46]],
      nap: [38, 774, 276], foot: [44, 788, 896, 28]
    }
  };
  const inks = {
    day: {
      ground: '#efe7d8', paper: '#fffaf0', stamp: '#fffefa', ink: '#182239', soft: '#414b5d',
      blue: '#0562c9', red: '#d5380e', mark: '#12457a', rule: '#18223924', shadow: '#3d2b14'
    },
    night: {
      ground: '#0c203d', paper: '#dfe6f3', stamp: '#f4f7fd', ink: '#14213d', soft: '#3c4a65',
      blue: '#1450a3', red: '#bb360e', mark: '#1a3a70', rule: '#14213d2b', shadow: '#000916'
    }
  };

  const load = src => {
    const image = new Image();
    image.src = src;
    return image.decode().then(() => image);
  };
  // The site's own symbols, in the ink of the card.
  const symbol = (id, colour, width, height) => {
    const {innerHTML} = document.querySelector(id);
    const box = document.querySelector(id).getAttribute('viewBox');
    return load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${width}" height="${height}" preserveAspectRatio="none" color="${colour}">${innerHTML}</svg>`));
  };

  function visit() {
    const today = new Date();
    return {
      heading: document.querySelector('#lesson-title span').textContent,
      rows: window.classResults?.() ?? [],
      opened: links.map(link => Boolean(link.closest('article').querySelector('.postmark'))),
      place: new URL(document.querySelector('link[rel="canonical"]').href).host,
      date: [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(part => String(part).padStart(2, '0')).join('.')
    };
  }

  function sheet([, , width, height], density, ink, grain) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const pen = canvas.getContext('2d');
    pen.scale(density, density);
    pen.fillStyle = ink;
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = pen.createPattern(grain, 'repeat');
    pen.fillRect(0, 0, width, height);
    return [canvas, pen];
  }

  function drawFront(pen, plan, painting) {
    const [, , width, height] = plan.sides[0];
    const wide = width - plan.margin * 2, high = height - plan.margin * 2;
    // The kitten, the boat and the light on the water, without the empty sky to the right.
    const cut = painting.naturalHeight * wide / high;
    pen.drawImage(painting, (painting.naturalWidth - cut) * .09, 0, cut, painting.naturalHeight, plan.margin, plan.margin, wide, high);
  }

  // A small print with a perforated edge.
  function stamp(prints, index, size, ink, density) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.round(size * density);
    const pen = canvas.getContext('2d');
    pen.scale(density, density);
    pen.fillStyle = ink.stamp;
    pen.fillRect(0, 0, size, size);
    pen.globalCompositeOperation = 'destination-out';
    pen.beginPath();
    for (let i = 0; i <= 14; i++) {
      for (const [x, y] of [[i / 14, 0], [i / 14, 1], [0, i / 14], [1, i / 14]]) {
        pen.moveTo(x * size + size * .0165, y * size);
        pen.arc(x * size, y * size, size * .0165, 0, 7);
      }
    }
    pen.fill();
    pen.globalCompositeOperation = 'source-over';
    const quarter = prints.naturalWidth / 2, edge = size * .06;
    pen.drawImage(prints, index % 2 * quarter + 1, (index >> 1) * quarter + 1, quarter - 2, quarter - 2, edge, edge, size - edge * 2, size - edge * 2);
    return canvas;
  }

  function drawBack(pen, plan, ink, art, notes) {
    const write = (text, x, y, weight, size, colour, right) => {
      pen.font = `${weight} ${size}px Jakarta, Noto, "PingFang SC", "Microsoft YaHei", sans-serif`;
      if ('letterSpacing' in pen) pen.letterSpacing = size * -.02 + 'px';
      pen.fillStyle = colour;
      const width = pen.measureText(text).width;
      pen.fillText(text, right ? x - width : x, y);
      return width;
    };
    const line = (x1, y1, x2, y2, width, dash = []) => {
      pen.beginPath();
      pen.setLineDash(dash);
      pen.lineWidth = width;
      pen.strokeStyle = ink.rule;
      pen.moveTo(x1, y1);
      pen.lineTo(x2, y2);
      pen.stroke();
      pen.setLineDash([]);
    };

    const [headingX, headingY, headingSize] = plan.heading;
    pen.font = `800 ${headingSize}px Jakarta, Noto`;
    const headingWidth = pen.measureText(notes.heading).width;
    pen.drawImage(art.underline, headingX - headingWidth * .02, headingY + headingSize * .1, headingWidth * 1.05, headingSize * .36);
    write(notes.heading, headingX, headingY, 800, headingSize, ink.ink);

    // One row for each subject. A question that has not been answered keeps a blank line.
    const [left, top, width, height, size] = plan.rows;
    pen.font = `750 ${size * .9}px Jakarta, Noto`;
    const column = Math.max(0, ...notes.rows.map(row => pen.measureText(row.subject).width)) + size * .95;
    notes.rows.forEach((row, i) => {
      const y = top + i * height;
      const right = left + width;
      write(row.subject, left, y + height * .41, 750, size * .9, ink.blue);
      write(row.shown, left + column, y + height * .41, 600, size, ink.ink);
      if (row.answer) {
        write(row.answer, left + column, y + height * .72, 500, size * .9, ink.soft);
        const status = write(row.status, right, y + height * .41, 700, size * .85, ink.red, true);
        if (row.first) {
          pen.save();
          pen.translate(right - status - size * 1.75, y + height * .41 - size * .84);
          pen.scale(size / 20, size / 20);
          pen.lineWidth = 3;
          pen.lineCap = pen.lineJoin = 'round';
          pen.strokeStyle = ink.red;
          pen.stroke(new Path2D('M3 12l7 7Q14 9 24 3'));
          pen.restore();
        }
      } else {
        line(left + column, y + height * .73, left + column + size * 9, y + height * .73, 1.5);
      }
      if (i < notes.rows.length - 1) line(left, y + height, right, y + height, 1);
    });
    line(...plan.fold, 2, [6, 5]);

    const tilt = [-2, 1.6, 1.2, -1.4], turn = [-14, -8, -20, -12], stampSize = 168;
    const about = (x, y, degrees, draw) => {
      pen.save();
      pen.translate(x, y);
      pen.rotate(degrees * Math.PI / 180);
      draw();
      pen.restore();
    };
    plan.stamps.forEach(([x, y], i) => about(x + stampSize / 2, y + stampSize / 2, notes.opened[i] ? tilt[i] : 0, () => {
      if (notes.opened[i]) {
        Object.assign(pen, {shadowColor: ink.shadow + '4d', shadowBlur: 9 * plan.density, shadowOffsetY: 4 * plan.density});
        pen.drawImage(stamp(art.prints, i, stampSize, ink, plan.density), -stampSize / 2, -stampSize / 2, stampSize, stampSize);
        pen.shadowColor = 'transparent';
      } else {
        pen.setLineDash([7, 5]);
        pen.lineWidth = 2;
        pen.strokeStyle = ink.rule;
        pen.strokeRect(-stampSize / 2 + 4, -stampSize / 2 + 4, stampSize - 8, stampSize - 8);
      }
    }));
    // A pale halo keeps the mark readable where it crosses a dark picture.
    Object.assign(pen, {shadowColor: ink.stamp, shadowBlur: 3 * plan.density, shadowOffsetY: 0});
    plan.stamps.forEach(([x, y], i) => {
      if (!notes.opened[i]) return;
      about(x + 138, y + 148, turn[i], () => { for (let n = 0; n < 3; n++) pen.drawImage(art.postmark, -52, -28, 104, 57); });
    });
    pen.shadowColor = 'transparent';

    const [napX, napY, napWidth] = plan.nap;
    pen.globalCompositeOperation = 'multiply';
    pen.drawImage(art.kitten, napX, napY, napWidth, napWidth * art.kitten.naturalHeight / art.kitten.naturalWidth);
    pen.globalCompositeOperation = 'source-over';

    const [from, to, ruleY, footSize] = plan.foot;
    line(from, ruleY, to, ruleY, 2);
    if (plan === plans.wide) write(notes.place, from, ruleY - footSize * .65, 650, footSize, ink.ink);
    else write(notes.place, to, ruleY - footSize * 2, 650, footSize, ink.ink, true);
    write(notes.date, to, ruleY - footSize * .65, 650, footSize, ink.ink, true);
  }

  let plan, prints, ink;

  async function draw() {
    const night = root.hasAttribute('data-night');
    ink = inks[night ? 'night' : 'day'];
    plan = upright.matches ? plans.tall : plans.wide;
    const {density} = plan;
    const [painting, stamps, kitten, grain, postmark, underline] = await Promise.all([
      load(artwork('homeward', night)), load(artwork('prints', night)), load('assets/books.webp'), load('assets/grain.webp'),
      symbol('#paw-postmark', ink.mark, 220 * density, 120 * density), symbol('#underline', '#ffc315', 480, 72),
      document.fonts.load('800 31px Jakarta'), document.fonts.load('800 31px Noto', '海边')
    ]);
    const notes = visit();
    prints = plan.sides.map(side => sheet(side, density, ink.paper, grain));
    drawFront(prints[0][1], plan, painting);
    drawBack(prints[1][1], plan, ink, {prints: stamps, kitten, postmark, underline}, notes);
    prints.grain = grain;

    const [wide, high] = plan.size;
    cards.style.setProperty('--ratio', wide / high);
    postcard.style.setProperty('--ground', ink.ground);
    sides.forEach((canvas, i) => {
      const [x, y, width, , turn] = plan.sides[i];
      Object.assign(canvas.style, {left: x / wide * 100 + '%', top: y / high * 100 + '%', width: width / wide * 100 + '%', rotate: turn + 'deg'});
    });
    const done = notes.rows.filter(row => row.answer).map(row => [row.subject, row.answer, row.status].join(' '));
    const opened = links.filter((_, i) => notes.opened[i]).map(link => link.textContent);
    cards.setAttribute('aria-label', [notes.heading, ...done, ...opened, notes.date].join(local('；', '; ')));
    pack.ready = null;
  }

  // Show each side at the size it has on this screen, so the small lettering stays clean.
  function fit() {
    if (!postcard.open || !prints) return;
    sides.forEach((canvas, i) => {
      const [print] = prints[i];
      canvas.width = Math.min(print.width, Math.round(canvas.clientWidth * devicePixelRatio));
      canvas.height = Math.round(canvas.width * print.height / print.width);
      const pen = canvas.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(print, 0, 0, canvas.width, canvas.height);
    });
  }

  // Both sides on one picture, ready for the download link.
  function pack() {
    const made = prints;
    return pack.ready ??= new Promise((resolve, reject) => {
      const {size: [wide, high], density} = plan;
      const [canvas, pen] = sheet([0, 0, wide, high], density, ink.ground, prints.grain);
      plan.sides.forEach(([x, y, width, height, turn], i) => {
        pen.save();
        pen.translate(x + width / 2, y + height / 2);
        pen.rotate(turn * Math.PI / 180);
        for (const [alpha, blur, drop] of [['40', 46, 22], ['40', 4, 2]]) {
          Object.assign(pen, {shadowColor: ink.shadow + alpha, shadowBlur: blur * density, shadowOffsetY: drop * density});
          pen.drawImage(prints[i][0], -width / 2, -height / 2, width, height);
        }
        pen.restore();
      });
      canvas.toBlob(blob => blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('Empty postcard')), 'image/jpeg', .92);
    }).then(url => {
      // The card may have been closed or redrawn in the meantime.
      if (made !== prints) return URL.revokeObjectURL(url);
      if (save.href.startsWith('blob:')) URL.revokeObjectURL(save.href);
      save.href = url;
    });
  }
  const noExport = () => { save.hidden = true; };
  save.addEventListener('click', event => {
    if (save.href.startsWith('blob:')) return;
    event.preventDefault();
    pack().then(() => save.click(), noExport);
  });

  let leaving = [];
  function enter() {
    const settle = 'cubic-bezier(.2,.7,.2,1)';
    postcard.animate({backgroundColor: ['transparent', getComputedStyle(postcard).backgroundColor]}, {duration: 320, easing: 'ease-out'});
    sides[0].animate({translate: ['0 14%', '0 0'], rotate: ['-8deg', sides[0].style.rotate], opacity: [0, 1]}, {duration: 620, easing: settle, fill: 'backwards'});
    // The back is pulled out from under the front.
    sides[1].animate({translate: upright.matches ? ['0 -34%', '0 0'] : ['-34% -46%', '0 0'], rotate: ['-3deg', sides[1].style.rotate]},
      {duration: 760, delay: 260, easing: settle, fill: 'backwards'});
    sides[1].animate({opacity: [0, 1]}, {duration: 200, delay: 260, fill: 'backwards'});
    save.animate({opacity: [0, 1]}, {duration: 300, delay: 620, fill: 'backwards'});
  }

  async function show() {
    if (postcard.open || souvenir.hasAttribute('aria-busy')) return;
    souvenir.setAttribute('aria-busy', 'true');
    try {
      await draw();
      postcard.showModal();
      fit();
      score.play([62, 69, 74], .07, .36);
      if (!still.matches) enter();
      // Encode the picture once the cards have settled, so the link works like any other download.
      setTimeout(() => { if (postcard.open) pack().catch(noExport); }, still.matches ? 0 : 1100);
    } finally {
      souvenir.removeAttribute('aria-busy');
    }
  }

  function close() {
    if (!postcard.open || leaving.length) return;
    score.play([81, 74], .065, .12);
    if (still.matches) return postcard.close();
    const timing = {duration: 240, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards'};
    leaving = [
      cards.animate({opacity: 0, translate: '0 26px'}, timing),
      save.animate({opacity: 0}, timing),
      postcard.animate({backgroundColor: 'transparent'}, timing)
    ];
    Promise.all(leaving.map(motion => motion.finished)).then(() => postcard.close(), () => {});
  }

  souvenir.setAttribute('aria-haspopup', 'dialog');
  // A local page can show the card, but the browser will not let it export the picture.
  if (location.protocol === 'file:') {
    souvenir.querySelector('use').setAttribute('href', '#full');
    save.hidden = true;
  }
  souvenir.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // If the card cannot be drawn, the link still leads to the painting.
    show().catch(() => window.open(souvenir.href, '_blank', 'noopener'));
  });
  postcard.querySelector('.close').addEventListener('click', close);
  postcard.addEventListener('click', event => {
    if (event.target === postcard || event.target === cards) close();
  });
  postcard.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  postcard.addEventListener('close', () => {
    for (const motion of leaving) motion.cancel();
    leaving = [];
    prints = null;
    for (const canvas of sides) canvas.width = canvas.height = 0;
    if (save.href.startsWith('blob:')) URL.revokeObjectURL(save.href);
    save.removeAttribute('href');
  });
  addEventListener('resize', fit);
  upright.addEventListener('change', () => { if (postcard.open) draw().then(() => { fit(); return pack(); }).catch(noExport); });
})();
