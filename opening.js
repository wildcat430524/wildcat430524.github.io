// A little flipbook for the coast. All poses, camera motion and ink share one clock.
(() => {
  'use strict';
  const page = document.documentElement;
  const stage = document.querySelector('.opening');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const skip = stage.querySelector('.skip-intro');
  const played = skip.querySelector('.stroke');
  const wakeButton = stage.querySelector('.wake-kitten');
  const skyButton = stage.querySelector('.dream-sky');
  const music = typeof score === 'undefined' ? null : score;
  const progress = stage.querySelector('.intro-progress');
  const replay = document.querySelector('.replay');
  const coast = document.querySelector('.coast');
  const hero = coast.closest('.hero');
  const pageSections = document.querySelectorAll('header, main > :not(.hero), footer');
  const fades = hero.querySelectorAll('.intro :is(p, .actions), .replay, .sundial');
  const title = hero.querySelector('h1');
  const inkline = title.querySelector('.name .stroke');
  const rays = document.querySelectorAll('.rays');
  const touch = 3.98, blackout = 4.30, dawn = 4.50;
  const perch = 5.67, keystroke = 6.67, signature = 8.40, duration = 9.00;
  const orbit = t => smooth(2.69, 3.39, t);
  const frontal = t => 1 - Math.cos(Math.PI * .5 * orbit(t));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const rad = Math.PI / 180;
  const clamp = v => Math.min(1, Math.max(0, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, t) => {
    const u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  let width, height, scale, stride, rise, wide, home, night, ink, paper, grain;
  const sleeping = -2.34;
  const napDuration = 6000;
  let nest, breeze, tick, pet, petAt, skyHover;
  // Most shapes are the same from one frame to the next: read those once.
  const shapes = new Map();
  function shape(d) {
    let path = shapes.get(d);
    if (!path) {
      if (shapes.size > 600) shapes.clear();
      shapes.set(d, path = new Path2D(d));
    }
    return path;
  }
  function fill(d, color) {
    ctx.fillStyle = color;
    ctx.fill(shape(d));
  }
  function line(d, color, size) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.stroke(shape(d));
  }
  function oval(x, y, rx, ry, color, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // A fixed tile keeps the paper still while the ink moves over it. Lay it out
  // once for the whole window: repeating a tile in every frame is slow.
  function layGrain() {
    grain = sheet(canvas.width, canvas.height, c => {
      c.setTransform(ctx.getTransform());
      c.fillStyle = flecks ??= paperGrain();
      c.fillRect(0, 0, width, height);
    });
  }
  let flecks;
  function paperGrain() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 192;
    const brush = tile.getContext('2d');
    const pixels = brush.createImageData(tile.width, tile.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const light = Math.random() > .6;
      pixels.data.fill(light ? 255 : 24, i, i + 3);
      pixels.data[i + 3] = Math.random() ** 3 * (light ? 17 : 9);
    }
    brush.putImageData(pixels, 0, 0);
    return ctx.createPattern(tile, 'repeat');
  }

  // Keep the flecks in the black ink attached to the drawing, like the
  // grain in the printed kitten. Both palettes use the same registration.
  const coats = [];
  const coverArt = new Image();
  const panorama = new Image();
  function pigment(scarlet = false, fineGrain = false) {
    const key = Number(night) + 2 * Number(scarlet) + 4 * Number(fineGrain);
    if (coats[key]) return coats[key];
    const tile = document.createElement('canvas');
    tile.width = tile.height = 192;
    const brush = tile.getContext('2d');
    const pixels = brush.createImageData(192, 192);
    const base = scarlet ? (night ? [255,76,20] : [248,64,5]) : (night ? [11,17,33] : [36,29,23]);
    let seed = 713;
    function random() {
      seed = 16807 * seed % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < pixels.data.length; i += 4) {
      // In the moving close-up a single bright fleck covers several pixels.
      const dust = ((random() - .61) * 21 + 140 * random() ** 28) * (fineGrain ? .44 : 1);
      pixels.data[i] = base[0] + dust;
      pixels.data[i + 1] = base[1] + .84 * dust;
      pixels.data[i + 2] = base[2] + .60 * dust;
      pixels.data[i + 3] = 255;
    }
    brush.putImageData(pixels, 0, 0);
    const pattern = ctx.createPattern(tile, 'repeat');
    pattern.setTransform(new DOMMatrix().scale(.46));
    coats[key] = pattern;
    return pattern;
  }

  // Short dry strokes for the close-up of the waking kitten.
  function hairs(points, count, color, size = 1) {
    const [x0,y0,x1,y1,x2,y2,x3,y3] = points;
    const strokes = new Path2D();
    for (let i = 0; i < count; i++) {
      const n = (i * 7 + 1) % 11, u = (i + .18 + .041*n) / count, v = 1 - u;
      const x = x0*v*v*v + 3*x1*u*v*v + 3*x2*u*u*v + x3*u*u*u;
      const y = y0*v*v*v + 3*y1*u*v*v + 3*y2*u*u*v + y3*u*u*u;
      const dx = (x1-x0)*v*v + 2*(x2-x1)*u*v + (x3-x2)*u*u;
      const dy = (y1-y0)*v*v + 2*(y2-y1)*u*v + (y3-y2)*u*u;
      const s = Math.abs(size) / (Math.hypot(dx,dy) || 1);
      const a = dx*s, b = dy*s, side = Math.sign(size);
      const l = 3.8 + n*.48;
      const w = (.62 + ((5*i)%7)*.23) * side;
      strokes.moveTo(x - a*1.8 - b*.95*side, y - b*1.8 + a*.95*side);
      strokes.quadraticCurveTo(x + a*1.1 + b*w, y + b*1.1 - a*w,
        x + a*l + b*w*.84, y + b*l - a*w*.84);
      strokes.lineTo(x + a*1.3 + b*.08, y + b*1.3 - a*.08);
      strokes.closePath();
    }
    ctx.fillStyle = color;
    ctx.fill(strokes);
  }

  // Time-aware Hermite tangents. A hold or reversal has zero velocity, so
  // planted toes never slip below a step, even when drawings are close together.
  function tangent(a, b, c, k) {
    if (!a || !c) return 0;
    const incoming = (b[k] - a[k]) / (b[0] - a[0]);
    const outgoing = (c[k] - b[k]) / (c[0] - b[0]);
    return incoming * outgoing > 0 ? 2 * incoming * outgoing / (incoming + outgoing) : 0;
  }

  function sample(frames, time) {
    const i = frames.findIndex(f => f[0] > time);
    if (i <= 0) return frames[i === 0 ? 0 : frames.length - 1].slice(1);
    const a = frames[i - 1], b = frames[i];
    const dt = b[0] - a[0], u = (time - a[0]) / dt;
    const ease = u * u * (3 - 2 * u);
    return a.slice(1).map((v, index) => {
      const k = index + 1;
      if (v === b[k]) return v;
      const enter = tangent(frames[i - 2], a, b, k);
      const exit = tangent(a, b, frames[i + 1], k);
      return mix(v, b[k], ease) + dt * u * (1 - u) * ((1 - u) * enter - u * exit);
    });
  }

  // Feet are sole positions relative to the moving step origin. Let the gaze
  // lead, then the chin, then the paw. Hold the head still through the swat.
  //  sec    head x y tilt   shoulder    hips    near fore / hind    far fore / hind    scarf
  const drawings = [
    // Chin nestled between paws. The near paw brushes the eye twice,
    // then reaches out first as the shoulders dip and the pelvis rises.
    [sleeping,-41,-47,-35,   -3,-36, 53,-37,   -21,  0,  70,  0,  -56,  0,  43,  0,    0],
    [-2.26, -42, -45,-37,   -3,-34, 53,-37,   -21,  0,  70,  0,  -56,  0,  43,  0,   -2],
    [-2.14, -42, -54,-30,   -4,-37, 53,-37,   -21,  0,  70,  0,  -56,  0,  43,  0,   -6],
    [-2.02, -43, -54,-29,   -4,-37, 53,-37,   -21,  0,  70,  0,  -56,  0,  43,  0,    1],
    [-1.88, -42, -75,-21,   -4,-42, 53,-37,   -12,-23,  70,  0,  -56,  0,  43,  0,    3],
    [-1.80, -40, -77,-22,   -5,-43, 53,-37,   -19,-55,  70,  0,  -56,  0,  43,  0,    3],
    [-1.70, -41, -74,-18,   -6,-41, 53,-37,   -17,-47,  70,  0,  -56,  0,  43,  0,    0],
    [-1.62, -40, -77,-22,   -5,-43, 53,-37,   -19,-56,  70,  0,  -56,  0,  43,  0,   -1],
    [-1.54, -41, -75,-19,   -7,-41, 53,-37,   -18,-49,  70,  0,  -56,  0,  43,  0,    1],
    [-1.44, -44, -71,-17,   -8,-42, 52,-38,   -32,-26,  70,  0,  -56,  0,  43,  0,   -2],
    [-1.31, -47, -64, -9,  -13,-39, 54,-43,   -67, -7,  73,  0,  -62, -4,  46,  0,   -3],
    [-1.20, -45, -58, -3,  -16,-28, 62,-59,   -76,  0,  85,  0,  -86,-10,  56,  0,   -5],
    [-1.07, -40, -55,  2,  -17,-24, 71,-75,   -76,  0,  94,  0,  -99,  -2, 66, -2,   -5],
    [-.93,  -39, -54,  0,  -18,-24, 73,-80,   -76,  0,  94,  0,  -99,  -2, 66, -2,   -3],
    [-.79,  -42, -54, -2,  -19,-24, 65,-76,   -76,  0,  94,  0,  -99,  -2, 66, -2,   -2],
    [-.66,  -50, -57,  3,  -24,-25, 46,-67,   -76,  0,  82,  0,  -99,  -2, 53, -2,   -9],
    [-.58,  -57, -65,  3,  -27,-28, 38,-57,   -76,  0,  70,  0,  -92,-10,  35, -6,   -8],
    [-.46,  -46, -92, -7,  -19,-50, 35,-39,   -76,  0,  64, -7,  -31,-12,  14,  0,    7],
    [-.36,  -34,-110,-15,  -13,-63, 34,-34,   -48,-18,  41,  0,  -15,  0,  14,  0,   14],
    // Let the feet settle under the body. The chin follows the rising wing
    // a beat after the eyes, and holds there as the first paw lifts.
    [-.26,  -30,-108,-19,  -14,-60, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,   13],
    [-.16,  -29,-105,-17,  -16,-57, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,    8],
    [-.07,  -30,-104,-12,  -17,-56, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,    4],
    [0,     -33,-107, -5,  -18,-57, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,    1],
    [.09,   -39,-113,  8,  -21,-61, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,   -3],
    [.17,   -42,-115, 12,  -24,-62, 34,-33,   -42, -4,  39,  0,  -15,  0,  14,  0,   -6],
    [.235,  -43,-112, 11,  -26,-64, 34,-36,   -58,-24,  39,  0,  -15,  0,  14,  0,   -3],
    [.305,  -47,-112,  5,  -44,-58, 31,-42,  -120,-75,  39,  0,  -15,  0,  14,  0,  -12],
    [.35,   -47,-112,  5,  -43,-58, 30,-44,  -114,-64,  39,  0,  -15,  0,  14,  0,  -15],
    [.43,   -54, -84,  9,  -35,-39, 29,-48,   -67,  0,  39,  0,  -15,  0,  14,  0,  -20],
    [.49,   -55, -62,  7,  -35,-25, 24,-36,   -67,  0,  39,  0,  -15,  0,  14,  0,  -10],
    // A long first stride. The back paws peel off in succession, then fold.
    [.56,   -71,-102, 23,  -44,-66, 15,-38,   -74,-19,  39,  0,  -45,-24,  22, -5,    1],
    [.635,  -75,-120, 22,  -48,-82, 23,-44,   -76,-44,  79, 14,  -52,-32,  51,  5,   14],
    [.725,  -76,-106, 10,  -45,-64, 42,-53,  -126,-40,  97,  2,  -83,-12,  54, -8,    3],
    [.82,   -68, -89, -5,  -34,-52, 32,-71,  -108,-13,  39,-18,  -61,-25,   4,-21,  -14],
    [.925,  -57, -80,-13,  -24,-49, 28,-78,   -74,  6,  19,-17,  -34,-10,   2,-29,  -26],
    [.98,   -52, -75,-10,  -25,-47, 31,-67,   -52,  0,  36,-18,  -24, -9,  12,-23,  -29],
    [1.012, -58, -64, -4,  -32,-31, 25,-52,   -52,  0,  31, -6,  -24,  0,   9,-13,  -22],
    [1.048, -61, -60,  7,  -35,-25, 17,-33,   -52,  0,  27,  0,  -24,  0,   6, -3,  -12],
    [1.075, -61, -69, 12,  -34,-34, 15,-30,   -52,  0,  27,  0,  -24,  0,   6,  0,   -9],
    // Rebound immediately with the other paw leading. Round the spine in flight.
    [1.12,  -60,-101, 18,  -33,-62, 15,-39,   -53,-22,  27,  0,  -65,-16,   8, -3,    4],
    [1.19,  -47,-113,  5,  -24,-69, 21,-54,   -29,-30,  50,  4,  -70,-26,  21,-13,   12],
    [1.275, -43,-104, -3,  -17,-54, 18,-68,   -29,-16,  27,-21,  -61,-27,  -1,-30,   -2],
    [1.38,  -54, -91,-11,  -24,-49, 23,-74,   -48,-23,  12,-21,  -89, -1,  32,-30,  -20],
    [1.49,  -50, -80, -9,  -23,-49, 32,-64,   -29, -9,  39,-25,  -59,  0,  13,-13,  -28],
    [1.525, -57, -66, -4,  -30,-29, 34,-48,   -29,  0,  44,-10,  -59,  0,  13, -6,  -23],
    [1.56,  -57, -62,  4,  -30,-28, 29,-33,   -29,  0,  43, -3,  -59,  0,  13,  0,  -16],
    // Check the insect, freeze, then stalk. Only the haunches wriggle.
    [1.665, -43,-103, 18,  -22,-54, 31,-38,   -29,  0,  41,  0,  -59,  0,  13,  0,   -1],
    [1.74,  -43,-103, 18,  -22,-54, 31,-38,   -29,  0,  41,  0,  -59,  0,  13,  0,   -3],
    [1.815, -60, -64,  1,  -37,-26, 34,-59,   -40, -7,  41,  0,  -59,  0,  13,  0,  -20],
    [1.86,  -61, -59,  4,  -38,-22, 23,-51,   -41,  0,  41,  0,  -59,  0,   9, -4,  -11],
    [1.925, -61, -59,  4,  -38,-22, 36,-57,   -41,  0,  37, -5,  -59,  0,   6,  0,   -8],
    // Rock back over the planted feet so the muzzle clears the next step.
    [1.99,  -53, -61,  9,  -31,-25, 24,-32,   -41,  0,  33,  0,  -59,  0,   6,  0,  -10],
    // Gather both paws under the chin, then carry them forward together.
    // Keep their silhouettes slightly staggered in the three-quarter view.
    [2.05,  -52,-108, 26,  -30,-72, 18,-43,   -60,-34,  33,  0,  -38,-16,  10, -6,    4],
    [2.13,  -68,-132, 21,  -47,-91, 22,-47,   -74,-62,  76, 10,  -49,-46,  47, 13,   15],
    [2.195, -77,-126, 13,  -57,-81, 30,-51,   -87,-54,  93,  1,  -65,-35,  62, 16,   10],
    [2.255, -75,-115,  3,  -62,-65, 33,-50,  -109,-43, 100, -8,  -97,-17,  71, 13,    3],
    [2.315, -75,-112, -5,  -70,-62, 33,-54,  -127,-53,  94,-13, -121,-23,  68,  9,   -4],
    [2.35,  -76,-110, -6,  -72,-60, 32,-56,  -129,-52,  84,-13, -125,-28,  59,  5,   -9],
    [2.40,  -75,-106,  0,  -64,-57, 32,-66,  -119,-39,  61,-13, -109,-21,  36, -5,  -16],
    [2.46,  -68, -95,  4,  -51,-55, 30,-78,   -99,-17,  37,-17,  -76, -4,  11,-20,  -25],
    [2.53,  -57, -82,-12,  -32,-48, 27,-84,   -74,  0,  25,-26,  -45, -4,   5,-29,  -35],
    // Absorb the landing on bare stone, then turn around the forepaws.
    [2.64,  -41, -81,-11,  -15,-47, 40,-72,   -60,  0,  39,-23,  -27,-11,  19,-33,  -32],
    [2.681, -45, -68, -7,  -25,-28, 37,-57,   -60,  0,  41,-12,  -29,  0,  17,-23,  -33],
    [2.723, -50, -54,  1,  -33,-21, 26,-36,   -60,  0,  39,  0,  -29,  0,  11, -8,  -22],
    [2.766, -52, -58,  5,  -34,-22, 21,-27,   -60,  0,  39,  0,  -29,  0,  11,  0,   -7],
    [ 2.841, -44, -80,   9, -29, -40,  24, -34, -60,   0,  39,   0, -29,   0,  11,   0,   5],
    [  2.96, -49, -97,   4, -34, -55,   9, -47, -46,   0,  30,   0, -42,   0, -12,   0,  -7],
    [  3.10, -48,-112,  -5, -40, -66, -19, -50, -33,   0,   4,   0, -55,   0, -46,   0, -18],
    [  3.26, -44,-126,  -3, -44, -78, -40, -46, -23,   0, -10,  -9, -64,   0, -77,  -9, -11],
    [  3.38, -44,-122,   2, -44, -74, -44, -44, -23,   0, -11,  -7, -64,   0, -78,  -7,  -4],
    [  3.50, -42,-121,   8, -42, -73, -44, -44, -23,   0, -11,  -7, -64,   0, -78,  -7,  -7],
    // Fold the wrist, then extend. The shoulder leads until the paw
    // is close enough for the last few inches to obscure the lens.
    [  3.61, -40,-125,   8, -41, -75, -43, -45, -23,   0, -11,  -7, -62, -26, -78,  -7, -12],
    [  3.72, -37,-129,   5, -39, -78, -42, -45, -23,   0, -11,  -7, -75, -50, -78,  -7, -11],
    [  3.82, -36,-131,   3, -39, -80, -42, -45, -23,   0, -11,  -7, -79, -56, -78,  -7,  -7],
    [  3.91, -36,-128,   1, -41, -78, -42, -45, -23,   0, -11,  -7, -82, -59, -78,  -7,  -1],
    [ touch, -37,-125,   0, -44, -75, -43, -44, -23,   0, -11,  -7, -83, -61, -78,  -7,   4],
    [ 4.055, -36,-121,  -2, -43, -72, -43, -44, -23,   0, -11,  -7, -83, -61, -78,  -7,   7],
    [  4.17, -35,-125,   1, -41, -75, -43, -44, -23,   0, -11,  -7, -83, -61, -78,  -7,  -8],
    [blackout, -34,-126,   4, -40, -76, -43, -44, -23,   0, -11,  -7, -83, -61, -78,  -7, -14]
  ];
  const jumps = [
    {start: .56, end: .98, height: 82},
    {start: 1.12, end: 1.49, height: 93},
    {start: 2.05, end: 2.64, height: 113}
  ];
  function motion(t) {
    let step = 0, lift = 0;
    for (const jump of jumps) {
      const u = clamp((t - jump.start) / (jump.end - jump.start));
      // Launch from the toes and take up the horizontal speed on contact.
      step += u - .36 * u * (1 - u) * (1 - 2 * u);
      lift += jump.height * 4 * u * (1 - u);
    }
    const pose = sample(drawings, t);
    if (t < -2) {
      const rest = 1 - smooth(sleeping, -2, t);
      const breath = (.5 - .5 * Math.cos(breeze * 2.6)) * rest;
      pose[1] -= 1.5 * breath;
      pose[2] -= pet * rest * 2.5;
      pose[4] -= 4 * breath;
      pose[6] -= 1.2 * breath;
    }
    if (t > 2.69) {
      // The planted feet are points on the top plane, not screen-space
      // keyframes. The near foreleg crosses in front of the far one.
      const foot = (i,x,z) => {
        const p = project(t,x - z*depth/170,z);
        const settle = smooth(2.69,2.84,t);
        pose[i] = mix(pose[i],p.x,settle);
        pose[i+1] = mix(pose[i+1],p.y,settle);
      };
      foot(7,-60,-20);
      if (t <= 3.50) foot(11,-29,20);
      else pose[12] += project(t,-29-20*depth/170,20).y*(1-smooth(3.50,3.61,t));
      foot(9,39,-34);
      foot(13,11,34);
    }
    return {step, lift, pose};
  }

  // Tangents along the tail, five equal lengths. The root counterbalances
  // the hips first. The hook at the tip finishes the gesture a beat later.
  const swishes = [
    [sleeping,8,74,149,190,154], [-2.19,8,74,149,190,158],
    [-1.94, 8,74,149,190,169], [-1.74, 8,74,149,190,176],
    [-1.56, 8,74,149,190,163], [-1.46, 1,66,155,181,170],
    [-1.37,-21,32,132,166,179], [-1.30,-45,-19,61,103,150],
    [-1.22,-57,-45,18,61,100], [-1.15,-67,-64,-33,12,70],
    [-1.09,-60,-74,-65,-25,35], [-1.04,-42,-69,-96,-104,-54],
    [-.97, -32,-78,-123,-162,-201], [-.91,-37,-84,-128,-176,-248],
    [-.77, -38,-85,-136,-184,-249], [-.67,-26,-63,-94,-161,-206],
    [-.56,-18,-47,-88,-118,-153],
    [-.42,  6,-26,-66,-100,-133], [-.31, 5,-16,-47,-86,-92],
    [-.15,  3,-23,-67,-111,-155],
    [0,      0,-17,-60, -94,-117], [.10,  0,-17,-60,-104,-153],
    [.22,    6,-15,-55, -96,-137], [.33,  2,-29,-71, -95,-108],
    [.44,  -21,-69,-92, -99, -68], [.55,-26,-67,-98, -92, -16],
    [.65,    9,-12,-63, -94, -69], [.75, 20,  9,-16, -63, -85],
    [.86,  -11,  5, 23,  16, -29], [.99,-40,-45, -9,  24,  26],
    [1.08, -25,-70,-82, -33,  15], [1.18, 10,-32,-83, -78, -24],
    [1.30,  18, 10,-21, -75,-114], [1.40,  8, 24, 21, -21, -82],
    [1.53, -35,-41,-12,  18, -12], [1.65, -3,-59,-89, -50, -12],
    [1.75,   3,-35,-80,-106, -94], [1.84, 13,-15,-67,-113,-164],
    [1.92,  -6,-40,-70,-107,-174], [2.02,-29,-63,-93,-100, -96],
    [2.12,  10, -7,-61, -97, -46], [2.24, 20, 20,-13, -67, -85],
    [2.34,  -2, 23,  4, -52,-107], [2.41,-21, -2, 29,   5, -70],
    [2.49, -31,-20, 13,  36,  -7],
    [2.64, -46,-58,-33,  10,  26], [2.73,-32,-77,-96, -63,  -2],
    [2.82,  -1,-39,-86,-124,-144], [2.94,  9,-15,-53,-116,-195],
    [3.06,  -7,-31,-75,-125,-165], [3.18,-15,-48,-68, -77,-75],
    [3.36,  -7,-23,-49, -65, -50], [3.5, 4, -18, -47, -64, -33],
    [3.61,   7,-12,-36, -58, -50], [3.86, 4,-11,-28,-53,-87],
    [4.16,   8,-14,-38, -62, -36], [4.59,12, -6,-26,-38,-17],
    [4.91,   4,-14,-37, -49, -81], [5.24, 7,-13,-30,-53,-44]
  ];

  function tail(x, y, t, sit, curled) {
    const angles = sample(swishes, t);
    const rest = 1 - smooth(sleeping, -2, t);
    angles[4] += rest * (4 * Math.sin(2.6 * breeze - .8) + 19 * pet);
    const folded = 1 - smooth(-1.45, -.84, t);
    let px = x + 19 + 5 * sit - 15 * folded, py = y - 8 + 32 * sit - 8 * folded;
    const hook = smooth(-1.09,-.96,t) - smooth(-.73,-.54,t);
    // On a narrow sill the root pivots in before the tip sweeps past it.
    px -= 10*hook + (portraitCoast.matches ? 11*pulse(t,-1.11,.14) : 0);
    py -= 11*hook;
    let path = `M${px} ${py}`, contour = path;
    const segment = 30 + 2*folded + 1.4*hook - 4*sit - 5.2*pulse(t,-1.155,.155);
    const weight = mix(18 + 3.6*folded + 2.6*hook, 22, sit);
    const bristles = new Path2D(), cuts = new Path2D();
    let ax = px, ay = py;
    for (const [i,angle] of angles.entries()) {
      const nx = px + segment * Math.cos(rad * angle);
      const ny = py + segment * Math.sin(rad * angle);
      const bx = (px + nx) / 2, by = (py + ny) / 2;
      const curve = `Q${px} ${py} ${bx} ${by}`;
      path += curve;
      contour = curled && i < 2 ? 'M' + bx + ' ' + by : contour + curve;
      // Lay the guard hairs along the *outside* of each bend. The inside
      // edge gets a broken pale line where the tail crosses the hind leg.
      if (t < -.31 && i) {
        for (let j = 0; j < 6; j++) {
          const u = (j+.26)/6, v = 1-u;
          const dx = (px-ax)*v+(bx-px)*u, dy = (py-ay)*v+(by-py)*u;
          const l = Math.hypot(dx,dy), tx = dx/l, ty = dy/l;
          const length = 3 + (j*7 + i) % 5;
          for (const side of [-1,1]) {
            const x = v*v*ax+2*u*v*px+u*u*bx + side*ty*weight*.5;
            const y = v*v*ay+2*u*v*py+u*u*by - side*tx*weight*.5;
            const bright = curled && side < 0 && (i>2 || i===2 && j>2);
            const stroke = bright ? cuts : bristles;
            const spread = side * (.46 + .24 * (j%4));
            stroke.moveTo(x-ty*side, y+tx*side);
            stroke.quadraticCurveTo(x+tx+ty*spread,y+ty-tx*spread,
              x+tx*length+ty*spread, y+ty*length-tx*spread);
            stroke.lineTo(x + tx*1.5, y + ty*1.5);
          }
        }
      }
      ax = bx;
      ay = by;
      px = nx;
      py = ny;
    }
    path += `L${px} ${py}`;
    contour += `L${px} ${py}`;
    const cream = night ? '#afd6f5' : '#ffe9c7';
    if (night || curled) line(contour, cream, weight + (night ? 1.85 : 1.18));
    line(path, ink, weight);
    if (t < -.31) {
      ctx.fillStyle = ink;
      ctx.fill(bristles);
      ctx.fillStyle = cream;
      ctx.fill(cuts);
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(rad * (angles[4] - 180));
      hairs([-11,0, -10,-8, -7,-11, 1,-10], 4, ink, .74);
      hairs([1,10, -6,11, -11,6, -10,-1], 4, ink, .71);
      if (curled) {
        fill('M-10 -4Q-7 -13 16 -11Q-4 -10 -10 -4M-2 -11L7 -13L1 -11M3 -10L17 -12L8 -10Z',cream);
      }
      ctx.restore();
    }
  }

  // The knee stays under the round of the haunch. Only the hock tilts
  // back as the heel lifts. Keep the toes flat right through the stretch.
  function hindleg(x, y, px, py, far, bow) {
    const rim = night ? '#c3e5ff' : '#ffeace';
    const knee = x - (far ? 29 : 16);
    const hock = px + 6;
    const heel = py-17;
    const hip = x + (far ? 0 : 30);
    const arch = `M${knee} ${y-8}
      C${hip-7} ${y-13} ${hip} ${y-12} ${hip} ${y+18}
      C${hip} ${y+38} ${px+24} ${heel-18} ${px+15} ${py-6}
      C${px+14} ${py-2} ${px+12} ${py} ${px+6} ${py}
      L${px-4} ${py} Q${px-21} ${py-10} ${px-4} ${heel}`;
    const tuck = `C${hock-8} ${heel-25} ${knee-8} ${y+48} ${knee} ${y+5}`;
    if (night) line(`M${hip} ${y+18} C${hip} ${y+38} ${px+24} ${heel-18} ${px+15} ${py-6}`,rim,1.84);
    fill(arch + tuck + 'Z',ink);
    ctx.save();
    ctx.globalAlpha *= bow;
    if (!far) {
      line(`M${px-4} ${heel}` + tuck, rim, .71);
      hairs([knee,y+7, knee-7,y+41, hock-6,heel-20, px-4,heel], 10,rim,-.68);
      hairs([hip,y+17, hip,y+38, px+24,heel-18, px+15,py-6], 9,ink,.85);
    }
    ctx.translate(px,py);
    const paw = 'M-14 0C-22 -2 -16 -17 -5 -16C5 -16 9 -9 9 -4L5 0Z';
    line('M-14 0C-22 -2 -16 -17 -5 -16Q1 -16 3 -13', rim, .69);
    fill(paw,ink);
    fill('M-9 0C-16 -5 -11 -14 -4 -14C-11 -12 -13 -5 -9 0M-3 0Q-10 -10 1 -11Q-8 -8 -3 0',rim);
    ctx.restore();
  }

  function leg(x, y, px, py, rear, far, sit, air, t) {
    const close = 1 - smooth(-.59, -.27, t);
    const bow = smooth(-1.44, -1.04, t) - smooth(-.7, -.35, t);
    if (rear && t < -.56) {
      if (t > -1.45) hindleg(x, y, px, py, far, bow);
      return;
    }
    const shade = night ? '#141f39' : '#302c2c';
    const color = far ? shade : ink;
    const up = Math.max(air, smooth(0, 19, -py)) * (1 - sit);
    // Show the second shoulder just below the first in the side view.
    const pounce = rear ? 0 : smooth(2.05, 2.18, t) - smooth(2.46, 2.64, t);
    const kick = rear ? smooth(2.05, 2.16, t) - smooth(2.35, 2.51, t) : 0;
    if (far) y += 13 * pounce;
    const dx = px - x, dy = py - 10 - y;
    const fold = 1 - smooth(24, 86, Math.hypot(dx, dy));
    const reach = rear ? 0 : smooth(42, 82, -dx) * up;
    const scoop = reach * smooth(27, 70, -py) * (1 - pounce);
    // Knees point forward, elbows back. Draw the hock separately from the
    // toes so the leg can fold without shortening the sole against the stone.
    const wrist = rear ? bow : close;
    const kx = mix(x + dx*.43 + (rear ? -23 : 17) * fold * (1 - pounce), x + (rear ? -12 : 7), wrist);
    let ky = mix(y + dy*.48 + (rear ? -6 : 4) * fold + (39 - 13*air) * scoop, y + (rear ? 32 : 12), wrist);
    let wx = mix(px + (rear ? 17 * fold : 5 + 8 * reach), px + (rear ? 12 : 16), wrist);
    let wy = mix(py - 15 - (rear ? 9 * fold : 1) + 10 * reach + (22 - 7 * air) * scoop, py - (rear ? 22 : 11), wrist);
    let angle = mix(up * (rear ? .52*smooth(10,53,dx) : mix(-.86,.08,reach) + (.81-.34*air)*scoop), 0, close);
    if (pounce) {
      // Both paws follow the forearms, curling down together after the miss.
      const curl = .45 * pulse(t, 2.42, .095) + .24 * pulse(t, 2.19, .11);
      angle = mix(angle, Math.atan2(-dy, -dx) - curl, pounce);
      ky = mix(ky, y + dy * .5 + (far ? 2 : 5), pounce);
      wx = mix(wx, px + 14 * Math.cos(angle), pounce);
      wy = mix(wy, py - 10 + 14 * Math.sin(angle), pounce);
    } else if (kick) {
      // The hind toes trail the hocks until the hips tuck for landing.
      wx = mix(wx, px - 14 * Math.cos(angle), kick);
      wy = mix(wy, py - 10 - 14 * Math.sin(angle), kick);
    }
    const ax = x + (rear ? 9*bow : 0);
    const ay = y + (rear ? -6*bow : close * (16 - 7*bow));
    const legPath = `M${ax} ${ay} Q${kx} ${ky} ${(kx + wx) / 2} ${(ky + wy) / 2}
      Q${wx} ${wy} ${px} ${py - 10}`;
    const radius = 13 - 2 * up + close * (1 + 2*up) + 3 * pounce;
    const pad = 10 + 2 * pounce;
    const weight = 20 + 3 * bow * rear;
    const thigh = rear && `M${x} ${y} Q${(x + kx) / 2} ${(y + ky) / 2}
        ${(x + 2 * kx + wx) / 4} ${(y + 2 * ky + wy) / 4}`;
    if (night) {
      ctx.save();
      if (far || rear || !close) line(legPath, '#99cbed', weight + 3);
      oval(px, py - 10, radius + 1.4, pad + 1.4, '#99cbed', angle);
      ctx.restore();
    }
    line(legPath, color, weight);
    if (thigh) line(thigh, color, 28);
    ctx.save();
    ctx.translate(px, py - 10);
    ctx.rotate(angle);
    oval(0, 0, radius, pad, color);
    if (close && (!far || rear)) {
      ctx.save();
      ctx.globalAlpha *= close;
      line('M-7 8Q-11 4 -7 0M0 10Q-3 4 0 1', '#ffe5ba', .75);
      ctx.restore();
    }
    if (pounce) {
      ctx.globalAlpha *= pounce * (far ? .68 : 1);
      line('M-12 5 Q-10 1 -6 1 M-7 10 Q-6 6 -2 5', night ? '#bde1ff' : '#ffe7c8', 1.1);
    } else if (!far && !rear && !close) {
      if (scoop > 0) {
        ctx.globalAlpha *= scoop;
        oval(-6, -5, 6, 6, color);
        oval(-8, 2, 6, 6, color);
        line('M-13 0 q2 -2 5 -1 M-11 5 q2 -2 4 -1', '#ffe7c8', 1.35);
      } else if (t > 2.8) {
        ctx.globalAlpha *= smooth(2.8, 3.02, t) * .8;
        line('M-10 6Q-11 2 -7 0M-5 9Q-7 5 -3 3', night ? '#bde1ff' : '#ffe7c8', .9);
      }
    }
    ctx.restore();
  }

  // Tuck the hind leg into the flank, then straighten it under the high
  // arch of the back. The pale cuts follow the knee, never the camera.
  function body(sx, sy, hx, hy, sit, t) {
    const tucked = 1 - smooth(-1.44, -1.04, t);
    const bow = smooth(-1.44, -1.04, t) - smooth(-.7, -.35, t);
    const a = {x: sx+13, y: sy-37-13*tucked+10*bow};
    const b = {x: sx+48-24*sit, y: sy-38-24*tucked-42*bow};
    const c = {x: hx+33+14*tucked-4*bow, y: hy-54-14*tucked-11*bow};
    const d = {x: hx+37+19*tucked-7*bow, y: hy-4+10*tucked+18*bow};
    const back = `M${sx-27} ${sy} Q${sx-18} ${sy-45} ${a.x} ${a.y}
      C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}
      Q${hx + 40 + 14*tucked - 19*bow} ${hy + 32 + 6*tucked + 6*bow} ${hx + 5-15*bow} ${hy + 32 + 4*tucked + 4*bow}`;
    const cx = sx - 12 - 18*tucked, cy = sy + 17 + 32*tucked + 17*bow;
    const lx = hx + 5-15*bow, ly = hy + 32 + 4*tucked + 4*bow;
    const c1x = mix(lx + (cx - lx) * 2 / 3 + 17*bow, hx-46, sit);
    const c1y = mix(ly + (cy - ly) * 2 / 3+21*bow, ly + 4, sit);
    const c2x = mix(sx - 27 + (cx - sx + 27) * 2 / 3+6*bow, sx - 31, sit);
    const c2y = mix(sy + (cy - sy) * 2 / 3+6*bow, sy + 37, sit);
    const outline = back + `L${lx} ${ly} C${c1x} ${c1y} ${c2x} ${c2y} ${sx - 27} ${sy}Z`;
    fill(outline, ink);
    if (night) {
      line(back,'#a9def3',1.5);
    }
    if (t < -.36) {
      ctx.save();
      const trim = night ? '#97bbdb' : '#ffe5c1';
      ctx.globalAlpha = 1 - smooth(-.66, -.36, t);
      hairs([a.x,a.y, b.x,b.y, c.x,c.y, d.x,d.y], 24, ink, 1.1);
      const raised = smooth(-2.1,-1.88,t)-smooth(-1.49,-1.29,t);
      if (raised) {
        ctx.save();
        ctx.globalAlpha *= raised;
        ctx.translate(sx,sy);
        fill('M-21 17Q-19 35 2 40Q-17 33 -21 17M-19 12Q-18 22 -14 25Q-20 19 -19 12M-16 18Q-14 23 -10 26L-14 23Z',trim);
        ctx.restore();
      }
      ctx.globalAlpha *= tucked;
      ctx.translate(hx,hy+9*raised);
      ctx.scale(1,1-.1*raised);
      fill('M-23 20C-54 0 -28 -51 21 -33C-25 -47 -51 -2 -23 20Z', trim);
      hairs([-36,1, -40,-18, -21,-38, -1,-35], 12, trim, .89);
      hairs([-17,-33, -30,-29, -41,-1, -25,15], 9, trim, -.57);
      fill('M-32 -15Q-26 -34 -3 -35Q-23 -33 -32 -15M-33 -9L-35 1L-35 -6M-39 -11L-37 -16L-39 -7Z',trim);
      ctx.restore();
    }
  }

  // At this distance the foreleg needs both an elbow and a wrist.
  // One contour rolls over the cheek, folds back and opens out on the sill.
  function foreleg(sx, sy, x, y, far, t) {
    const rim = night ? '#b6dafa' : '#ffeace';
    const bow = smooth(-1.43,-1.15,t);
    if (far) {
      const forearm = `M${x-8} ${y-15}
        C${x+23} ${y-18-5*bow} ${sx-44-23*bow} ${sy+14-23*bow} ${sx-29} ${sy-14}
        L${sx+7} ${sy-5}
        C${sx+2} ${sy+26} ${x+37} ${y} ${x-1} ${y}Z`;
      if (night) line(forearm, rim, 1.96);
      fill(forearm,ink);
      return;
    }
    const rub = smooth(-2,-1.86,t) - smooth(-1.53,-1.38,t);
    const elbowX = sx + 20 + 12*bow + 2*rub;
    const elbowY = sy + 9 - 8*rub - 23*bow;
    // The wrist and forearm share an outside contour. Only the inside
    // crease crosses the paw as it turns inward against the eyelid.
    const a = [x+1,y-16-6*rub];
    const b = [x+15+4*rub, y-28+11*bow-1*rub];
    const c = [elbowX-13+11*rub-14*bow, elbowY-8-13*rub+21*bow];
    const d = [elbowX,elbowY];
    const e = [elbowX+6-4*rub-9*bow, elbowY+17+4*rub-5*bow];
    const f = [sx-4-8*bow+10*rub, elbowY+27-12*rub+8*bow];
    const g = [sx-7-18*bow+7*rub, elbowY+24-17*rub+10*bow];
    const h = [sx-15-20*bow+11*rub, elbowY+25-23*rub+12*bow];
    const j = [x+14-3*rub, y+1+7*rub];
    const k = [x+5*rub,y-2+bow+1*rub];
    const top = `M${a}C${b} ${c} ${d}`;
    const inner = `C${e} ${f} ${g} C${h} ${j} ${k}`;
    fill(top + inner + 'Z',ink);
    ctx.save();
    ctx.globalAlpha *= 1-smooth(-.65,-.56,t);
    ctx.lineCap = 'butt';
    line(top,rim,.66);
    hairs([...a,...b,...c,...d],12,rim,.53);
    ctx.globalAlpha *= Math.max(.55*bow, rub);
    line(`M${g} C${h} ${j} ${k}`,rim,.56);
    hairs([...d,...e,...f,...g], 9,rim,.74);
    if (rub) {
      hairs([...g,...h,...j,...k],4,rim,.48);
      line(`M${e[0]-5} ${e[1]-4} Q${f[0]+6} ${f[1]+3} ${g}`,rim,.49);
    } else if (bow) {
      const [cx,cy] = d;
      fill(`M${cx-38} ${cy+32} Q${cx-6} ${cy+29} ${cx+3} ${cy+12}
            Q${cx-8} ${cy+31} ${cx-38} ${cy+32}Z`,rim);
    }
    ctx.restore();
  }

  function fingers(x, y, far, t) {
    const rub = far ? 0 : smooth(-2,-1.86,t) - smooth(-1.53,-1.38,t);
    const reach = smooth(-1.43,-1.2,t) - smooth(-.6,-.35,t);
    const trim = night ? '#bde1ff' : '#ffebca';
    ctx.save();
    ctx.translate(x, y-8.9-2.3*rub);
    ctx.rotate(-.20 * rub);
    ctx.scale(1 + .14*rub, 1 + .26*rub - .045*reach);
    const top = 'M-15.9 2C-15.5 -3 -9 -9 -.5 -8.8C9 -9 15 -5 15 3';
    const toes = 'C-16.6 8 -11 9 -7.6 8.3Q-5.5 10 1.1 8.4Q4 10 8.6 8.3Q13 8 15 3';
    fill(top+'Z',ink);
    fill('M-15.9 2'+toes+'L13 -1L-12 -2Z',ink);
    const cap = far ? .67 : rub;
    if (cap) {
      ctx.save();
      ctx.globalAlpha *= cap;
      line('M-15.9 2'+toes,trim,.69);
      ctx.restore();
    }
    fill('M-6.3 8.6C-9 7.5 -9.3 2 -4.5 -.9Q-9 3.3 -6.3 8.6M3.5 9C.5 7.6 0 2.3 5 -.8Q.5 3.4 3.5 9Z', trim);
    fill('M-15.8 4Q-18 -8 -1 -9.6Q10 -10 15 -2Q8 -10 -1 -8.6Q-15 -6.9 -15.8 4Z',trim);
    if (far) line('M15 -2Q17 2 14 5',trim,.5);
    hairs([-15,1,-14,-4,-8,-9,1,-8.7],7,trim,.49);
    if (reach > 0) {
      ctx.globalAlpha *= reach;
      fill('M-15 1Q-19 3 -16 8Q-16.8 4 -14.1 3M-8 5Q-11 8 -8 11Q-9 8 -6 7M2 5Q-1 8 2 11Q1 8 3.5 7', trim);
    }
    ctx.restore();
  }
  function scarf(x, y, angle, t, sit) {
    // The knot is bound to the head. The two loose ends lag behind the jump.
    ctx.save();
    ctx.translate(x, y);
    const folded = 1 - smooth(-.47, .08, t);
    const stretch = smooth(-1.42,-1.03,t) - smooth(-.8,-.48,t);
    const rub = smooth(-2.15,-1.91,t) - smooth(-1.54,-1.3,t);
    ctx.rotate((angle - 29*stretch + 3*rub) * rad);
    ctx.save();
    ctx.scale(1-.22*stretch-.18*rub,1-.075*stretch-.22*rub);
    const f = folded;
    const red = pigment(true);
    // The ends lag the knot by different amounts.
    const then = sample(drawings, t - .075);
    const before = sample(drawings, t - .145);
    const ripple = mix((Math.sin(t * 12 - .7) * .36 + (then[1] - y + 34) / 76) * (1 - sit), .25 * Math.sin(3 * breeze), folded);
    const tip = mix((Math.sin(t * 12 - 2.2) * .52 + (before[1] - y + 34) / 100) * (1 - sit), .35 * Math.sin(3 * breeze - 1), folded);
    const long = mix(110,109,sit) - 31*f;
    const lift = f * (2.4 * Math.sin(3*breeze) - 6 * pulse(t,-1.19,.24));
    const lower = `M-2 2 C${23-3*f} ${-6+8*ripple+7*f} ${43-8*f} ${11+8*tip-39*f-sit*15} ${long-41+19*f+7*sit} ${15+14*tip-42*f-sit*4}
      C${long-33+43*f+8*sit} ${18+9*tip-48*f-12*sit} ${long-31+40*f+19*sit} ${22+12*tip-37*f-17*sit} ${long-22+38*f+21*sit} ${25+13*tip-45*f-lift+19*rub}
      C${long-48+54*f+24*sit} ${15+11*tip-29*f+8*rub} ${65+2*f} ${33+13*ripple+8*sit-54*f} ${32+19*f} ${15+13*ripple-24*f}
      Q${20+4*f} ${5+9*ripple+3*f} 0 4Z`;
    const upper = `M-4 3 C${19-15*f} ${-25+14*ripple+19*f} ${28-33*f} ${-6+10*ripple-30*f} ${43-21*f} ${-8+9*ripple-38*f}
      C${long-48+18*f} ${-32+12*tip-18*sit-26*f} ${long-33+17*f} ${-28+20*tip+8*sit-8*f} ${long} ${-15+20*tip-32*f+lift-7*sit}
      C${long-31+18*f} ${-20+20*tip-14*f} ${long-32} ${13+12*ripple-58*f} ${long-62+19*f} ${6+10*ripple-34*f}
      Q${26-8*f} ${-5+8*ripple+8*f} 0 3Z`;
    const blush = ctx.createLinearGradient(0,0,61,-19);
    blush.addColorStop(0, '#762009a6');
    blush.addColorStop(.29, '#a8250940');
    blush.addColorStop(.6,'#ff90111c');
    blush.addColorStop(1, '#ffc21900');
    for (const ribbon of [lower,upper]) {
      line(ribbon,'#81250c',.86);
      fill(ribbon,red);
      fill(ribbon,blush);
    }
    ctx.save();
    ctx.clip(new Path2D(upper+lower));
    ctx.globalAlpha = f;
    fill('M-3 1Q10 -10 13 -24Q10 -6 -3 4M6 0Q26 -2 33 -16Q24 -1 6 1M39 -31Q52 -45 66 -43Q47 -44 39 -31', '#a42708');
    fill('M6 -28Q17 -46 32 -47Q19 -45 6 -28M44 -24L52 -26L48 -24M16 -38L22 -42L20 -40Z','#ff9830');
    ctx.restore();
    ctx.restore();
    ctx.scale(1-.17*f,1-.17*f);
    const knot = 'M-11 -3C-11 -9 -3 -12 2 -5C11 -8 15 8 6 9Q2 10 -1 6Q-8 4 -11 -3Z';
    line(knot, '#752008', 1.28);
    fill(knot, red);
    fill('M-11 -3Q-7 -9 1 1Q-6 -5 -11 -3M-4 4Q-4 -6 6 -5Q-1 -5 -4 4M1 0Q1 5 6 9Q2 9 1 0M10 0Q11 6 7 9L10 7Z', '#a52c0a');
    line('M-8 -5L-7 -7M5 -3L7 -1', '#ff9941', .82);
    ctx.restore();
  }
  function pulse(t, at, halfWidth) {
    return 1 - smooth(0, halfWidth, Math.abs(t - at));
  }

  // Independent ear tips. The near ear hears the wings before the head
  // turns. Flatten both in the air, then let them spring back out of phase.
  const ears = [
    [sleeping,-46,-52,  8,-71], [-2.27,-60,-41, 11,-78],
    [-2.19,-47,-69, 26,-66], [-2.10,-49,-60, 12,-79],
    [-2.02,-50,-60, 15,-76], [-1.85,-46,-56, 9,-65],
    [-1.76,-48,-55, 11,-64], [-1.63,-45,-57, 9,-66],
    [-1.48,-48,-57, 16,-61], [-1.26,-27,-50, 31,-47],
    [-1.06,-12,-57, 24,-48], [-.91,-11,-58, 25,-46],
    [-.77,-13,-59, 24,-49], [-.66,-26,-63, 27,-58],
    [-.54,-40,-76, 30,-64], [-.39,-46,-65, 30,-78],
    [-.29,-43,-65, 37,-67], [-.20,-51,-56, 35,-68],
    [-.09,-45,-67, 32,-72],
    [0,    -42,-71, 34,-69], [.09, -41,-72, 39,-63], [.15,-42,-69, 42,-59],
    [.22,  -43,-65, 52,-49], [.29, -43,-65, 35,-66], [.39,-43,-66, 40,-62],
    [.49,  -52,-49, 54,-47], [.62, -29,-58, 54,-43], [.76,-28,-59, 54,-42],
    [.92,  -40,-66, 39,-61], [1.05,-53,-50, 56,-46], [1.13,-32,-67, 44,-58],
    [1.27, -35,-62, 47,-54], [1.45,-41,-68, 38,-64], [1.56,-53,-49, 53,-48],
    [1.66, -39,-71, 34,-69], [1.72,-41,-66, 46,-56], [1.79,-44,-64, 38,-64],
    [1.87, -49,-57, 47,-57], [1.97,-49,-57, 49,-55], [2.12,-26,-57, 55,-42],
    [2.29, -33,-62, 51,-50], [2.40,-40,-67, 35,-65], [2.58,-38,-63, 43,-58],
    [2.73, -56,-45, 56,-44], [2.78,-54,-51, 50,-48], [2.842,-40,-71, 41,-63],
    [2.92, -45,-64, 32,-71], [3.01,-50,-58, 44,-61], [3.084,-38,-69, 48,-54],
    [3.19, -46,-65, 42,-72], [3.33,-45,-69, 45,-69],
    [3.44, -46,-67, 49,-62], [3.55,-44,-71, 45,-71], [3.84,-45,-69, 44,-70],
    [4.04, -51,-56, 52,-55], [4.17,-44,-72, 44,-70], [4.33,-46,-68, 47,-65],
    [4.55, -43,-70, 44,-70], [4.72,-48,-63, 47,-64], [4.95,-44,-72, 44,-71]
  ];

  function blink(t, shut, open, release) {
    return smooth(shut - .037, shut, t) - smooth(open, open + release, t);
  }

  function face(x, y, tilt, wind, t, target) {
    const doze = 1 - smooth(-2.22, -1.85, t);
    const close = 1 - smooth(-.54, 0, t);
    const stretch = smooth(-1.43, -1.08, t) - smooth(-.79, -.5, t);
    const rubbing = smooth(-2.08,-1.87,t) - smooth(-1.54,-1.32,t);
    const front = frontal(t);
    const glance = smooth(2.77, 3.22, t) - smooth(3.46, 3.66, t);
    const turn = smooth(-.10, .145, t) - .39 * pulse(t, 1.275, .155) + .31*pulse(t,2.79,.32) - 1.22 * front + 1.16 * stretch + .23 * close;
    const bounce = .68 * pulse(t, 1.048, .076) + .85 * pulse(t, 1.56, .089) + pulse(t, 2.727, .103);
    const rush = pulse(t, .69, .18) + pulse(t, 1.21, .14) + pulse(t, 2.18, .23);
    const stalk = smooth(1.74, 1.83, t) - smooth(1.99, 2.07, t);
    const r = tilt * rad;
    const sx = 1 + .078*front + .088 * bounce - .032 * rush + .025 * close - .18*stretch;
    const sy = 1 + .033*front - .135 * bounce + .032 * rush - .18 * stretch;
    const cream = night ? '#ffefc3' : '#ffedce';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.scale(sx, sy);
    let [lx, ly, rx, ry] = sample(ears, t);
    // The butterfly as the tilted head sees it.
    const tx = (target.x - x) * Math.cos(r) + (target.y - y) * Math.sin(r);
    const ty = (target.y - y) * Math.cos(r) - (target.x - x) * Math.sin(r);
    if (doze) {
      const twitch = doze * (pulse(breeze % 4.7, 3.5, .16) + pet * .7);
      lx -= 6 * twitch;
      ly += 11 * twitch;
      rx += 7 * doze * pulse(breeze % 4.7, 3.77, .13);
      ry -= 8 * doze * pet;
      // Even asleep, the ears turn to whoever comes close.
      const away = Math.hypot(tx, ty, 1);
      const heed = doze * guest.near * (1 - smooth(80, 330, away));
      lx += 9 * heed * tx / away;
      ly += 6 * heed * ty / away;
      rx += 11 * heed * tx / away;
      ry += 7 * heed * ty / away;
    }
    // The crown is a continuous curve under both ears. Sink each ear into
    // the cheek so its base stays round even at the extremes of a flick.
    const w = 1 - close;
    const ex = lx, ey = ly;
    const fx = rx + 3 * stretch, fy = ry - 9*stretch;
    const rim = night ? '#bddff7' : '#ffe7be';
    const left = -48 - 6*w;
    const right = 44 + 10*w;
    const crown = -40 - 5*w - 2*front;
    const temple = -24;
    const cheek = 39 + w - 2*front;
    const a = left + 3, b = -21 + w * 7;
    const c = -11 + 25*w, d = right - 8;
    const outer = `M${a + 16*stretch} -5 C${ex - 6 - 9*stretch} ${ey + 25} ${ex - 7} ${ey + 2 - 12*stretch} ${ex} ${ey - 12*stretch}
      C${ex + 6} ${ey - 2 - 12*stretch} ${b+5+20*stretch} ${-37-9*stretch} ${b+12+21*stretch} -28 L-21 -5Z`;
    const inner = `M${c-4+6*stretch} -24 C${c-1+11*stretch} ${-44+7*stretch} ${fx-7} ${fy-1} ${fx} ${fy}
      C${fx+8} ${fy} ${d+2+8*stretch} -32 ${d+4+4*stretch} -13 L7 -10Z`;
    const outline = `M${left} 1 C${left+.8} -21 -29 ${crown} -4 ${crown}
      C22 ${crown} ${right-2} ${temple} ${right} -2 C${right+3} 24 24 ${cheek} -4 ${cheek}
      C-30 ${cheek} ${left-2} 21 ${left} 1Z`;
    const knot = 42 + 2*close + 6*rubbing + 6*stretch - 9*front;
    const knotY = 37 - 23*close - 26*doze + rubbing - 22*stretch - 5*front;
    const band = `M${-19+28*close} ${29-15*close}
      C${-5+33*close} ${47-21*close} 31 ${43+close} ${right-4} 22
      Q${right+4} 7 ${knot} ${knotY}`;
    if (front) {
      ctx.save();
      ctx.globalAlpha = front;
      line('M-32 26Q-15 53 33 32', '#9f2c09', 15);
      line('M-32 26Q-15 53 33 32', pigment(true), 13);
      fill('M-14 44Q6 47 28 36Q12 49 -14 44','#ff9122');
      ctx.restore();
    }
    line(band, '#7c260c', 12);
    line(band, pigment(true), 10.7);
    line(band, '#b8370d', .65);
    if (night) {
      line(outer, rim, 2.1);
      line(inner, rim, 2.1);
      line(outline, rim, 2.1);
    }
    fill(outer, ink);
    fill(inner, ink);
    // Irregular tapered cuts are drawn in the direction of the inner fur.
    function feather(path, x, y, x1, y1, x2, y2) {
      ctx.save();
      ctx.clip(new Path2D(path));
      ctx.globalAlpha *= .90;
      ctx.strokeStyle = rim;
      ctx.lineWidth = .46;
      ctx.beginPath();
      for (let i = 0; i <= 11; i++) {
        const u = i/11;
        const px = mix(x1,x2,u), py = mix(y1,y2,u) - 1.5*Math.sin(4*i);
        const a = i%11 === 0 ? 0 : Math.abs(.5-u)*.82 + .082*(i%3) + .06;
        const qx = mix(x,px,a), qy = mix(y,py,a);
        const curl = Math.sin(i*11)*1.24;
        ctx.moveTo(px,py);
        ctx.bezierCurveTo(mix(qx,px,.74)+curl,mix(qy,py,.74)-1.12,
          mix(qx,px,.38)-1,mix(qy,py,.38),qx,qy);
        ctx.quadraticCurveTo(mix(qx,px,.49)+.6,mix(qy,py,.52),px+.22,py-2.4);
      }
      ctx.stroke();
      line(`M${x1} ${y1} Q${x-2} ${y} ${x} ${y} Q${x+3} ${y} ${x2} ${y2}`, rim, .49);
      ctx.restore();
    }
    feather(outer, ex+1.4, ey+5.6-12*stretch, a+2+20*stretch, -14-7*w-14*stretch, b-5+19*stretch, -31-3*w-3*stretch);
    feather(inner, fx-.45, fy+5.4, c+5+12*stretch, -36-2*w+8*stretch, d-10+6*stretch, -30-4*w+13*stretch);
    fill(outline, ink);
    if (close) {
      ctx.save();
      ctx.globalAlpha *= close;
      hairs([left+3,-12, -38,-29, -23,-40, -4,-40], 12, ink, .71);
      hairs([20,-33, 33,-25, 43,-19, 44,-2], 7, ink, .64);
      hairs([44,-2, 47,24, 24,39, -4,39], 11, ink, .65);
      if (rubbing) line('M-33 31Q-24 38 -10 38M-27 35L-15 38', rim, .54*rubbing);
      hairs([left,1, left-2,21, -30,39, -4,39], 10, ink, -.8);
      ctx.globalAlpha *= 1-rubbing;
      fill('M36 20Q26 37 4 39Q29 38 36 20M17 37L10 39L21 36Z',rim);
      ctx.restore();
    }
    // Move the pupils before the muzzle. At full stretch the pupils stay
    // inside the whites, and a closing lid masks the iris instead of scaling it.
    const gaze = Math.atan2(target.y - y, target.x - x) - r;
    // First a drowsy glance, then keep the wing in sight through the head tilt.
    const watch = .40 * pulse(t, -2.03, .22) + .46 * smooth(-.67, -.47, t)
        + .54 * smooth(-.32, -.12, t) - smooth(2.98, 3.16, t);
    const alert = pulse(t, .135, .21) + pulse(t, 1.67, .10) + pulse(t, 2.30, .16);
    const look = 1 + .10 * alert + .068 * glance + .085 * front;
    const pupil = .585 + .10 * alert + .14 * stalk + (.065 + .075*pulse(t,3.52,.19)) * front - .045*rubbing;
    function eye(cx, cy, width, height, farSide) {
      const lag = farSide ? .014 : 0;
      // One sleepy eye stays half open before the rub. After the stretch,
      // the two lids lift a little apart, then widen together in focus.
      const peek = farSide ? (.48 * smooth(-2.24, -2.04, t) + .44 * smooth(-1.98, -1.82, t))
        * (1 - smooth(-1.64, -1.46, t)) : 0;
      const lift = smooth(-.69, -.53, t + (farSide ? .042 : 0));
      const shut = t < 0 ? 1 - peek - .56 * lift - .44 * smooth(-.51, -.27, t)
        : blink(t - lag, 1.535, 1.554, .061)
        + blink(t, 2.693, 2.748, .073)
        + blink(t, 3.10, 3.119, .061) + blink(t, 4.034, 4.123, .095);
      const op = 1 - shut;
      const sleepy = smooth(-1.98,-1.82,t) - smooth(-1.60,-1.45,t);
      // Face to face, both eyes converge on the visitor.
      const ax = tx - cx, ay = ty - cy, away = Math.hypot(ax, ay, 54);
      const meet = front * guest.near;
      const dx = (Math.cos(gaze)*watch + sleepy*1.17) * width*.305
        + front * (farSide ? 1 : -1) * 1.16 + meet * width*.29 * ax/away;
      const dy = (Math.sin(gaze)*watch + sleepy*1.31) * height*.28 + front
        + meet * height*.27 * ay/away;
      ctx.save();
      ctx.translate(cx, cy);
      if (!farSide && rubbing) ctx.globalAlpha *= 1-smooth(-1.92,-1.81,t)+smooth(-1.51,-1.4,t);
      ctx.rotate(-.09 * (1-front) + (farSide ? .51 : -.39) * shut * doze + .06*close
        - (farSide ? .34 : .08)*rubbing + (farSide ? 1.08 : .12)*stretch);
      const slit = t < 0 ? smooth(.035, .22, op) : smooth(.22,.47,op);
      if (slit < 1) {
        ctx.save();
        ctx.globalAlpha *= 1 - slit;
        ctx.scale(width / 13, 1);
        fill('M-11 2C-6 -4 5 -4 11 2Q1 -1.6 -11 2Z', cream);
        ctx.restore();
      }
      if (slit) {
        ctx.globalAlpha *= slit;
        // The lids meet along the same smile arc as the closed eye.
        const w = width * (1 - .23 * shut);
        const h = height * op;
        const corner = w * (1 - .31 * shut);
        const high = -h * (1 - .28 * stalk - .17 * bounce) - 2 * shut;
        const low = h - 2 * shut;
        const lids = new Path2D();
        lids.moveTo(-w, shut);
        lids.bezierCurveTo(-corner, high * .55, -w * .55, high, 0, high);
        lids.bezierCurveTo(w * .55, high, corner, high * .55, w, shut);
        lids.bezierCurveTo(corner, low * .55, w * .55, low, 0, low);
        lids.bezierCurveTo(-w * .55, low, -corner, low * .55, -w, shut);
        ctx.fillStyle = cream;
        ctx.fill(lids);
        ctx.clip(lids);
        oval(dx, dy, width * pupil, height * (.695 + .08 * alert + .09 * stalk + .026 * front), ink);
        const catchlight = 2.08 - .83*close - .25*front;
        oval(dx + width * .235, dy - height * .305, catchlight, catchlight, cream);
        if (shut > 0) {
          ctx.strokeStyle = cream;
          ctx.lineWidth = (t < 0 ? 1.35 : 3) * shut;
          ctx.stroke(lids);
        }
      }
      ctx.restore();
    }
    // Open out the far cheek until both eyes face the viewer.
    const farX = mix(-23 - 11 * turn - 2.2*rubbing, -36, stretch);
    const nearX = mix(17 - 14 * turn - 4*close, -10, stretch);
    eye(farX, -1 + front + 6*close - 19*stretch,
      mix(14 - 3 * turn, 15.7, front) * look - 1.65*close + stretch - 2.8*rubbing,
      (17 + front) * look - 5*close, true);
    eye(nearX, 5*close - 9*stretch,
      (15+.7*front) * look - 2.65*close + 2*stretch, 18 * look - 5*close, false);
    const nose = mix(-4 - 15 * turn + .7*front - 3*close, -35, stretch);
    const noseY = 12 + 5*close + 2*rubbing - 19*stretch;
    ctx.save();
    ctx.translate(nose, noseY);
    ctx.rotate(.27*stretch);
    const tip = 1 - .26 * smooth(-.47, 0, t) + .39 * front;
    ctx.scale(tip, tip);
    fill('M-3.4 0q2-1.45 6.4-.58q1.4.38.55 1.25l-2.94 3.18q-.5.6-1.31-.32l-2.8-2.37q-.85-.76.10-1.16Z', cream);
    ctx.restore();
    // A single swept brush mark changes colour at the cheek contour.
    for (const side of [-1, 1]) {
      ctx.save();
      if (side > 0) ctx.globalAlpha *= (1 - smooth(-2.0,-1.8,t) + smooth(-1.53,-1.34,t));
      const whiskers = new Path2D();
      for (const n of [-1,0,1]) {
        const left = side < 0;
        const opened = smooth(-.71,-.53,t);
        const root = left ? -41 - 5*stretch : mix(9-1.5*n-14*stretch,29-3*n,opened);
        const height = (left ? 9 - 7*doze - 12*stretch : 17 - 8*stretch) + 3.4*n;
        const x0 = mix(side*(46-10*front),root,close);
        const y0 = mix(13 + n*5, height, close);
        const dx = side * mix(17+21*front, left ? 25 + 6*n*stretch : 27-3*n+8*stretch-6*opened, close);
        const end = y0 + n*(5 + 2*close + 3*stretch) + (rush - stalk)*2 + close + (left ? -8 : 8)*stretch;
        const taper = 1.25 - .52*close;
        const control = y0+n*5-3.6*close - (left ? 7 : -2)*stretch;
        whiskers.moveTo(x0, y0);
        whiskers.quadraticCurveTo(x0+dx*.55, control-taper, x0+dx, end);
        whiskers.quadraticCurveTo(x0+dx*.55, control+taper, x0, y0+.17);
      }
      ctx.fillStyle = night ? cream : ink;
      ctx.fill(whiskers);
      if (front || (close && (side > 0 || !doze))) {
        ctx.clip(new Path2D(outline));
        ctx.fillStyle = cream;
        ctx.globalAlpha *= close + front;
        ctx.fill(whiskers);
      }
      ctx.restore();
    }
    ctx.restore();
    const kx = x + knot * sx * Math.cos(r) - knotY * sy * Math.sin(r);
    const ky = y + knot * sx * Math.sin(r) + knotY * sy * Math.cos(r);
    scarf(kx,ky,wind,t,front);
  }

  // Keep the same ink all the way to the tips. The wrist disappears
  // behind the foreshortened foreleg as it comes up against the glass.
  const paw = new Path2D('M-23 14Q-35-19-17-23Q-11-35 4-30Q9-29 12-25C25-25 31-10 26 6Q21 25 2 27Q-17 27-23 14Z');
  const pressAngle = -.14;
  function reach(t, shoulder, sy, x, y) {
    const [size, flip, turn] = sample([
      [3.50, .34, .0, 0], [3.61, .39, .21,-.62], [3.72,.54,.89,-.42],
      [3.82, .57, .98,-.32], [3.91,.86,1,-.22], [touch,1.1,1,pressAngle],
      [blackout,1.1,1,pressAngle]
    ], t);
    const elbow = mix(shoulder+5, x+20-.72*guest.reach, flip);
    const bend = mix(-34, Math.min(-32,y+31), flip);
    ctx.save();
    const arm = new Path2D();
    arm.moveTo(shoulder+5*flip,sy+13);
    arm.bezierCurveTo(shoulder+4,bend+5,elbow,bend+3,elbow,bend-4);
    arm.quadraticCurveTo(x+2,bend-10*flip, x,y);
    ctx.lineWidth = 20 + 5*flip;
    const lift = smooth(3.5,3.575,t);
    const rim = night ? '#a1d6f8' : '#ffdfaa';
    ctx.globalAlpha = flip * .78;
    ctx.strokeStyle = rim;
    ctx.lineWidth += 2.4;
    ctx.stroke(arm);
    ctx.lineWidth -= 2.4;
    ctx.strokeStyle = ink;
    ctx.globalAlpha = lift;
    ctx.stroke(arm);
    oval(shoulder+4,sy+13,13,14,ink);
    ctx.translate(x,y);
    ctx.rotate(turn);
    // Find the point of contact in paw coordinates. The pad travels
    // towards it, accelerating as the distance to the camera closes.
    const cover = clamp((t - touch + .048) / (blackout - touch + .048));
    let shade = 0;
    if (cover) {
      const lens = ctx.getTransform();
      const center = lens.inverse().transformPoint({x: canvas.width * contact.x, y: canvas.height * contact.y});
      // Large enough to hide the corner furthest from the visitor.
      const radius = Math.hypot(canvas.width * Math.max(contact.x, 1 - contact.x),
        canvas.height * Math.max(contact.y, 1 - contact.y)) / Math.hypot(lens.a, lens.b) / 21;
      const move = smooth(.01, .86, cover);
      ctx.translate(center.x * move, center.y * move - 5 * Math.sin(move * Math.PI));
      ctx.rotate(.16 * move);
      const zoom = Math.pow(Math.max(2, radius / size), cover * (.54 + .46 * cover));
      ctx.scale(zoom, zoom);
      shade = smooth(.04, .95, cover);
    }
    ctx.scale(size, size * (.9 + .1 * flip));
    // Backlight along the outside contour keeps black fur legible over the chest.
    ctx.lineWidth = 1.5 - 1.3 * shade;
    ctx.strokeStyle = rim;
    ctx.globalAlpha = lift*(.35+.46*flip)*(1-shade);
    ctx.stroke(shape('M-22 16Q-35-19-17-23Q-11-35 4-30Q9-29 12-25C25-25 31-10 26 6Q24 15 18 19'));
    ctx.globalAlpha = lift;
    ctx.fillStyle = ink;
    ctx.fill(paw);
    if (cover) {
      ctx.globalAlpha = shade;
      ctx.fillStyle = '#000';
      ctx.fill(paw);
    }
    ctx.restore();
  }

  // During the turn the hocks open out either side of the chest. Bring
  // the planted foreleg in front of the right haunch as it takes the weight.
  function seated(hx,hy,sit) {
    const rim = night ? '#a9dcff' : '#ffe5ba';
    ctx.save();
    ctx.translate(hx,Math.min(-1,hy+44));
    const unfold = smooth(.42,.99,sit);
    ctx.scale(.28+.72*unfold,1);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      const hip = 'M9-41C23-67 51-45 48-23Q49-11 42-9C41-2 19-4 13-12Z';
      if (night) line(hip,rim,1.1);
      fill(hip,ink);
      ctx.globalAlpha = unfold;
      fill('M28-46Q44-47 46-23Q40-44 28-46M35-13Q44-11 45-19Q45-11 35-13',rim);
      hairs([32,-45,40,-41,43,-37,45,-33],7,rim,.48);
      ctx.restore();
    }
    fill('M-24-53Q-5-32 25-51L27-15Q3 0-25-10Z',ink);
    ctx.restore();
  }

  function planted(px,py,weight) {
    const rim = night ? '#a9dcff' : '#ffe5ba';
    ctx.save();
    ctx.globalAlpha = weight;
    ctx.translate(px,py);
    if (px < -44) ctx.scale(-1,1);
    const leg = 'M-9-74C-11-51-7-35-11-20C-11-16-16-17-16-8Q-15 2 0 0Q14 0 13-10Q10-67 4-70L-9-74Z';
    fill(leg,ink);
    fill('M-9-62C-12-45-6-31-12-18Q-19-11-15-5Q-18-12-10-17C-4-28-10-47-9-62M8-51Q14-18 13-9Z',rim);
    line('M-14-4Q-8 2 4 0Q13-1 13-10M-8-1Q-11-6-6-9M-1 0Q-4-4 0-8',rim,.8);
    hairs([-10,-38,-8,-30,-10,-25,-11,-18],6,rim,-.59);
    ctx.restore();
  }

  const glints = 'M0 0Q4 -22 8 -23T3 0Z M10 4Q25 -15 27 -10T11 7Z M16 13Q35 8 34 13T15 16Z';
  function kitten(pose, t, target, lift) {
    const [x, y, angle, sx, sy, hx, hy, fx, fy, bx, by, f2x, f2y, b2x, b2y, wind] = pose;
    const sit = orbit(t);
    const reaching = t > 3.50;
    const contact = 1 - smooth(0, 12, lift);
    if (contact) {
      ctx.save();
      const shade = night ? '#04162c69' : '#25456a45';
      const grounded = smooth(2.72,2.79,t);
      for (const [px,py,up] of [[fx,fy,false],[f2x,f2y,reaching],[bx,by,false],[b2x,b2y,false]]) {
        const floor = up ? -3 : py*grounded;
        ctx.globalAlpha = contact * (1 - smooth(0,9,floor-py));
        oval(px,floor,15,2.5,shade);
      }
      ctx.globalAlpha = contact * smooth(2.79,3.04,t);
      oval(hx, mix(0,-9,sit), 49, 6, shade);
      ctx.restore();
    }
    // Change the layer only once the tip has cleared the rear paw.
    const curled = t < -1.24;
    if (!curled) tail(hx, hy, t, sit, false);
    const air = smooth(0, 32, lift);
    const close = 1 - smooth(-.55, -.28, t);
    leg(hx, hy, b2x, b2y, true, true, sit, air, t);
    const rub = t < -.56;
    if (rub) foreleg(sx, sy, f2x, f2y, true, t);
    else if (t <= 3.58) leg(sx - 8 - 10*sit, sy, f2x, f2y, false, true, sit, air, t);
    body(sx, sy, hx, hy, sit, t);
    leg(hx, hy, bx, by, true, false, sit, air, t);
    if (curled) tail(hx, hy, t, sit, true);
    if (!rub) leg(sx+17*sit, sy, fx, fy, false, false, sit, air, t);
    if (sit > .46) {
      seated(hx,hy,sit);
      planted(fx,fy,smooth(.64,1,sit));
      const rest = 1-smooth(3.5,3.58,t);
      if (rest) planted(f2x,f2y,smooth(.65,1,sit)*rest);
    }
    face(x, y, angle, wind, t, target);
    if (rub) foreleg(sx, sy, fx, fy, false, t);
    if (reaching) reach(t, sx-14, sy, f2x, f2y-10);
    if (close) {
      ctx.save();
      ctx.globalAlpha = close;
      fingers(f2x, f2y, true, t);
      fingers(fx, fy, false, t);
      ctx.restore();
    }
    // The same three little rays as the signature on the landing page.
    const peek = .84 * pulse(t, .135, .14) + pulse(t, 1.69, .13);
    if (peek > 0) {
      ctx.save();
      ctx.translate(x + 58, y - 45);
      ctx.scale(peek, peek);
      fill(glints, '#ffb918');
      ctx.restore();
    }
    // They ask for a high five as well, while nobody is near enough to meet.
    const offer = pulse(t, 3.80, .19) * (1 - guest.near);
    if (reaching && offer > 0) {
      ctx.save();
      ctx.translate(f2x - 17, f2y - 30);
      ctx.scale(-.62 * offer, .62 * offer);
      fill(glints, '#ffb918');
      ctx.restore();
    }
  }

  function wash(y, depth, top, base) {
    const color = ctx.createLinearGradient(0, y, 0, y + depth);
    color.addColorStop(0, top);
    color.addColorStop(1, base);
    return color;
  }

  // The stair is one solid silhouette. Derive every cap and riser from its
  // corners so there are no gaps, even with fractional scale factors.
  const depth = 54, lip = 18;
  // Four steps for the four tools, from the top down. Each seal repeats the
  // picture on that project's stamp: computer, paper plane, beacon and rocket.
  const tools = [...document.querySelectorAll('.projects h3 a')].map(link => link.textContent);
  const seals = [
    'M-11-15H11Q14-15 14-12V3Q14 6 11 6H-11Q-14 6-14 3V-12Q-14-15-11-15ZM-4.5-9V-7M4.5-9V-7M-5-2.5Q0 1.5 5-2.5M-13 11H13L16 16H-16Z',
    'M-20 -6L20 -16L7 17L-3 7L-10 14L-11 0ZM-11 0L20 -16L-3 7M-10 14L-3 7',
    'M-10 17L-6 -3H6L10 17M-10 -3H10M-6 -3V-12H6V-3M-10 -12L0 -19L10 -12M-15 17H15M-7 6L7 2M-17 -9L-12 -8M17 -9L12 -8',
    'M-10 4Q-4 -16 16 -17Q16 2 -4 10ZM-8 0L-15 1L-18 9L-10 7M0 9L-1 16L-9 19L-7 11M-12 11L-16 15M2 -7a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0'
  ].map(d => new Path2D(d));
  function seal(i, t, step) {
    const impact = i === 3 ? .05 : jumps[2 - i].end;
    const lit = smooth(impact - .06, impact + .12, t);
    const flash = pulse(t, impact + .1, .24);
    ctx.save();
    ctx.translate(step.l + .5 * step.w, step.y + 37 - 14 * closeUp(t));
    // Each landing writes the tool's name beside its seal and keeps the pair
    // centred. The last riser turns away with the camera, so it starts early.
    const named = tools[i] && (i ? smooth(impact + .02, impact + .32, t) : smooth(impact - .24, impact + .04, t));
    let room;
    if (named) {
      ctx.font = '700 17px Jakarta, sans-serif';
      ctx.textBaseline = 'middle';
      room = ctx.measureText(tools[i]).width + 9;
      ctx.translate(-.5 * room * named, 0);
    }
    ctx.save();
    const s = (.76 + .12 * lit + flash * .09 - .18 * closeUp(t)) * step.size;
    ctx.scale(s, s);
    const gold = night ? '#ffe49b' : '#fff6d4';
    const lineColor = night ? '#6498cb' : '#469ec9';
    if (flash) {
      ctx.save();
      ctx.globalAlpha *= flash;
      oval(0, 0, 32 + 8 * flash, 32 + 8 * flash, '#fff8b4b8');
      ctx.restore();
    }
    oval(0, 0, 27, 27, lit ? '#ffbd2e' : lineColor);
    oval(0, 0, 25, 25, lit ? gold : night ? '#244f84' : '#c9ecf4');
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = lit ? '#c06716' : lineColor;
    ctx.stroke(seals[i]);
    ctx.restore();
    if (named) {
      ctx.beginPath();
      ctx.rect(27, -16, room * named, 32);
      ctx.clip();
      ctx.fillStyle = night ? '#ffecc0' : '#1a5a94';
      ctx.fillText(tools[i], 33, 1);
    }
    ctx.restore();
  }
  // Each new tread grows from the preceding corner. The sleeping kitten
  // remains on the very same sill when the camera pulls back.
  const closeUp = t => 1 - smooth(-.83, .18, t);
  function stone(t) {
    const close = closeUp(t);
    const x0 = -stride / 2 - depth / 2 - 35 * (1 - close);
    const h = rise * 3 + 67 - 27 * close;
    const steps = [];
    let corner = 4;
    for (const i of [3, 2, 1, 0]) {
      const start = -1.04 + (2 - i) * .245;
      const size = i === 3 ? 1 : smooth(start, start + .48, t);
      corner -= size;
      steps[i] = {l: corner * stride, y: corner * rise, w: stride * size, size};
    }
    const edge = night ? '#86aace' : '#fffef3';
    const bevel = night ? '#3d6794' : '#fff8db';
    ctx.save();
    ctx.translate(x0, lip);
    // A short contact shadow grounds the steps on the empty page.
    const shadow = night ? '#04132b' : '#305a83';
    ctx.fillStyle = wash(h, 13, shadow + '29', shadow + '00');
    ctx.fillRect(steps[0].l, h, (4 - corner) * stride, 13);
    const wall = new Path2D();
    wall.moveTo(steps[0].l, h);
    for (const {l,y,w} of steps) {
      wall.lineTo(l, y);
      wall.lineTo(l + w, y);
    }
    wall.lineTo(4 * stride, h);
    wall.closePath();
    ctx.fillStyle = wash(0, h, night ? '#19487a' : '#a4dbf3', night ? '#234b73' : '#e1f2f3');
    ctx.fill(wall);
    ctx.save();
    ctx.clip(wall);
    ctx.globalAlpha *= .24;
    fill('M-10 46L105 3H159L-10 71Z M8 73L150 13H165Z M156 162L358 81H400Z M199 155L408 80H425Z', edge);
    ctx.restore();

    for (const i of [3, 2, 1, 0]) {
      const {l, y, w, size} = steps[i];
      if (!size) continue;
      const r = l + w;
      const drop = i === 3 ? h - y : steps[i+1].y - y;
      const shade = wash(y - lip, rise, night ? '#071e48' : '#217dc5', night ? '#103667' : '#61afe0');
      fill(`M${r - .5} ${y}l${depth + .5} ${-2 * lip}v${drop}l${-depth - .5} ${2 * lip}Z`, shade);
      fill(`M${r} ${y}l${depth} ${-2 * lip}v6l${-depth} ${2 * lip}Z`, night ? '#294c76' : '#ffde8a');
      fill(`M${l} ${y}l${depth} ${-2 * lip}h${w}l${-depth} ${2 * lip}Z`,
        wash(y - 2 * lip, 2 * lip, night ? '#385e89' : '#ffe399', night ? '#5c83a9' : edge));
      if (i > 0 && steps[i - 1].size && w > 58) {
        fill(`M${l} ${y}l${depth} ${-2 * lip}h58l-36 9 13 -1Z`, night ? '#1d416e' : '#92cfed');
      }
      if (w > 134) fill(`M${r - 134} ${y - 10}l122 -7 -33 6 -21 -1Z`, edge);
      line(`M${l} ${y}h${w}l${depth} ${-2 * lip}`, edge, 1.7);
      fill(`M${l} ${y}H${r}v6L${l + 126 * size} ${y + 8}H${l}Z`, bevel);
      fill(`M${l} ${y + 6}H${r}v6L${l + 82 * size} ${y + 15}l${14 * size} -2L${l} ${y + 17}Z`, night ? '#143767' : '#6bb7e4');
      seal(i, t, steps[i]);
    }
    ctx.restore();
  }

  function daisies(t) {
    ctx.save();
    ctx.transform(1, 0, -.12 + .1 * Math.sin(5 * t), 1, 0, 0);
    fill('M-13 0Q-18 -27 -28 -33Q-14 -27 -7 -8Q-14 -36 -5 -52Q-9 -27 0 -5Q8 -36 28 -40Q16 -30 10 -7Q29 -24 42 -17Q26 -13 20 0Z', night ? '#217487' : '#39a791');
    fill('M-16 0Q-28 -15 -37 -15Q-14 -17 -6 -3Q-2 -29 12 -44Q3 -18 4 -6Q10 -18 23 -17L12 0Z', night ? '#80aa79' : '#9acb52');
    for (const [x,y,size] of [[-14,-42,15],[14,-28,11]]) {
      line(`M1 -2 Q${x * .3} ${y * .72} ${x} ${y}`, '#247674', 2);
      for (let p = 0; p < 7; p++) {
        const a = p * tau / 7 + t * .17;
        oval(x + Math.cos(a) * size * .53, y + Math.sin(a) * size * .4, size * .42, size * .23,
          x < 0 ? '#ffc425' : '#fffdf0', a);
      }
      oval(x, y, size * .31, size * .26, x < 0 ? '#ed7917' : '#ffb800');
    }
    ctx.restore();
  }

  // The lens approaches from camera right. Begin with the same oblique
  // projection as the wide drawing, then shorten the focal length and
  // drop to eye level. The treads, flowers and feet share this space.
  function project(t,x,z,y = 0) {
    const u = orbit(t), a = Math.PI*.5*u;
    const c = Math.cos(a), s = Math.sin(a);
    const across = (x+44)*c + z*(depth/170*c-s);
    const away = (x+44)*s + z*c;
    const k = 1/(1 + u*away/465);
    return {x:-44 + across*k, y:(y - away*mix(lip/85,.158,u))*k, k};
  }

  function summit(t) {
    function panel(a,b,c,d,colour) {
      ctx.beginPath();
      ctx.moveTo(a.x,a.y);
      ctx.lineTo(b.x,b.y);
      ctx.lineTo(c.x,c.y);
      ctx.lineTo(d.x,d.y);
      ctx.closePath();
      ctx.fillStyle = colour;
      ctx.fill();
    }
    function edge(a,b,amount) {
      return {x:a.x, y:mix(a.y,b.y,amount)};
    }
    const base = 3*rise + 67;
    const ivory = night ? '#86aace' : '#fffef3';
    for (let i = 3; i >= 0; --i) {
      const x0 = (i-.5)*stride - 35;
      const y = i*rise;
      const plane = h => [project(t,x0,-85,h), project(t,x0+stride,-85,h),
                          project(t,x0+stride,85,h),project(t,x0,85,h)];
      const [a,b,c,d] = plane(y);
      const [A,B,C,D] = plane(base);
      if (b.x > a.x) {
        panel(a,b,B,A,wash(y,base-y,night ? '#19487a' : '#a4dbf3',night ? '#234b73' : '#e1f2f3'));
        panel(a,b,edge(b,B,10/(base-y)),edge(a,A,10/(base-y)),night ? '#143767' : '#6bb7e4');
        panel(a,b,edge(b,B,5/(base-y)),edge(a,A,5/(base-y)),night ? '#3d6794' : '#fff8db');
        ctx.save();
        ctx.transform((b.x-a.x)/stride,(b.y-a.y)/stride,0,(a.k+b.k)*.5,a.x,a.y);
        const shine = .24*(1-smooth(2.69,2.98,t));
        if (shine && i===0) {
          ctx.save();
          ctx.globalAlpha = shine;
          fill('M0 22L105-15H159L0 50ZM8 55L150-5H165Z',ivory);
          ctx.restore();
        }
        seal(i,t,{l:0,w:stride,y:0,size:1});
        ctx.restore();
      }
      const dark = night ? '#16477b' : '#419add';
      const pale = night ? '#254c78' : '#bde7f7';
      if (c.x>b.x) panel(b,c,C,B,wash(b.y,base-y,dark,pale));
      if (d.x<a.x) {
        panel(d,a,A,D,wash(d.y,base-y,dark,pale));
        panel(d,a,edge(a,A,6/(base-y)),edge(d,D,6/(base-y)),night ? '#51739b' : '#ffdf94');
      }
      panel(a,b,c,d,wash(Math.min(c.y,d.y),42,night ? '#385e89' : '#ffe399',night?'#5c83a9':ivory));
      ctx.beginPath();
      ctx.moveTo(d.x,d.y);
      ctx.lineTo(a.x,a.y);
      ctx.lineTo(b.x,b.y);
      ctx.strokeStyle = ivory;
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }
  }

  // A close sprig crosses in front of the lens in the opposite direction
  // to the high clouds. Its root never slides across the summit.
  function cliffFlowers(t,near) {
    const amount = smooth(-.35,.15,t);
    if (!amount) return;
    const p = near ? project(t,-116,-74) : project(t,-115,67);
    ctx.save();
    ctx.translate(p.x,p.y);
    const r = amount*p.k*(near ? .67 : .48);
    ctx.scale(near?r:-r,r);
    daisies(.52*t + (near?1:3));
    ctx.restore();
  }

  function staircase(t, step, lift, left, bottom, unit) {
    ctx.save();
    ctx.translate(left, bottom);
    ctx.scale(unit, unit);
    if (t > 2.69) summit(t);
    else stone(t);
    cliffFlowers(t,false);
    const garden = 1 - smooth(-1.42, -1.13, t);
    if (garden) {
      for (const [x,y,s] of [[-108,5,.7],[105,-7,1.02],[116,-8,.63]]) {
        ctx.save();
        ctx.translate(3 * stride + x, 3 * rise + y);
        ctx.scale(s * garden * (x < 0 ? 1 : -1), s * garden);
        daisies(breeze * .46 + x);
        ctx.restore();
      }
    }
    for (let i = 0; i < 4; i++) {
      const distance = Math.abs(i - (3 - step));
      const shadow = (1 - smooth(0, .50, distance)) * clamp(1 - lift / 145);
      if (shadow > 0) {
        ctx.save();
        ctx.globalAlpha *= shadow * .46;
        ctx.translate(i * stride + (3 - step - i) * stride * .31 - 4 - 40*orbit(t), i * rise);
        ctx.scale(79 - lift * .3, 9);
        const shade = ctx.createRadialGradient(0,0,.3,0,0,1);
        shade.addColorStop(0,'#294475');
        shade.addColorStop(1,'#295e9900');
        oval(0, 0, 1, 1, shade);
        ctx.restore();
      }
    }
    for (const [i, jump] of jumps.entries()) {
      const u = (t - jump.end) / .32;
      if (u <= 0 || u >= 1) continue;
      ctx.save();
      ctx.translate((2 - i) * stride, (2 - i) * rise);
      ctx.globalAlpha *= 1 - u;
      for (let j = 0; j < 5; j++) {
        const side = j % 2 ? 1 : -1;
        const arc = 4 * u * (1 - u);
        oval(side * (41 + j * 6 + u * 46), -2 - arc * (j * 9 + 12),
          2.5, 5, j % 3 ? '#ffb817' : '#fffaf2', side * (.5 + u * 2.4));
      }
      ctx.restore();
    }
    ctx.restore();
  }

  const sparkle = new Path2D('M0-1Q.08-.08.72 0Q.08.08 0 1Q-.08.08-.72 0Q-.08-.08 0-1');
  function star(x, y, r, color, tilt = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(r, r);
    ctx.fillStyle = color;
    ctx.fill(sparkle);
    ctx.restore();
  }

  // The little compass rose on the coast doubles as a bedside lamp.
  function sky(t, x, y, unit) {
    const light = 1 - smooth(-1.49, -.99, t);
    if (!light) return;
    ctx.save();
    ctx.translate(x, y - (1 - light) * 42 * unit);
    ctx.scale(unit, unit);
    ctx.globalAlpha = light;
    const gold = night ? '#ffe09c' : '#efa936';
    const blue = night ? '#80c5f1' : '#5197c6';
    const drift = 6 * Math.sin(.47 * breeze);
    // Two layers of torn-edged clouds move at different depths.
    ctx.save();
    ctx.translate(-drift, 0);
    fill('M-166 -98Q-146 -96 -128 -104Q-112 -123 -95 -111Q-85 -127 -57 -120Q-72 -118 -68 -117L-13 -125L-85 -109L-44 -113Q-79 -106 -91 -105L-125 -99Z M-156 -92L-78 -100L-115 -93Z',
      night ? '#193c64' : '#e1eff2');
    fill('M-153 -101Q-128 -104 -119 -110Q-114 -114 -103 -112L-123 -108L-117 -107Z M-15 -146L58 -155L20 -147Z',
      night ? '#2d567f' : '#fffeef');
    ctx.restore();
    ctx.save();
    ctx.translate(nest.sunX, nest.sunY);
    const active = skyButton.matches(':hover, :focus-visible') ? 1 : 0;
    skyHover = mix(skyHover, active, 1 - Math.exp(-6 * tick));
    const r = 33 + 2 * skyHover + Math.sin(2 * breeze) * .68;
    const halo = ctx.createRadialGradient(0,0,r * .6,0,0,r * 2.25);
    halo.addColorStop(0, night ? '#72b7e84f' : '#ffda6555');
    halo.addColorStop(1, night ? '#548af200' : '#ffc71b00');
    oval(0,0,r * 2.25,r * 2.25,halo);
    ctx.save();
    ctx.rotate(.055 * Math.sin(breeze) + skyHover * .34);
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, tau);
    ctx.strokeStyle = gold;
    ctx.lineWidth = .56;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(tau / 4);
      star(0, r + 7, 6.5 + 2 * skyHover, gold);
      oval(12, r + 8, .9, .9, gold);
    }
    ctx.restore();
    oval(0, 0, r, r, wash(-r, 2*r, night ? '#fffde4' : '#ffe73e', night ? '#ffdc87' : '#ffb611'));
    if (night) {
      oval(10, -7, r * .83, r * .83, '#174069');
      star(12,-4,7,'#fffabd');
      star(23,-12,3.2,'#fffabd');
    } else {
      fill('M-30 -8Q-26 -25 -10 -28Q-24 -19 -30 -8Z', '#fff7a8');
    }
    ctx.restore();
    ctx.save();
    ctx.translate(drift * 1.6, 0);
    fill('M-4 -90L73 -115L65 -115L107 -126Q119 -138 133 -134Q139 -138 151 -138Q139 -137 133 -130L157 -132L124 -124L140 -126Q108 -116 92 -116L114 -123L65 -109L74 -110Z M100 -111L149 -117L129 -112Z',
      night ? '#416c9b' : '#b7e0f1');
    fill('M8 -99L57 -111L46 -110Q72 -119 93 -121Q102 -132 115 -128Q132 -140 144 -135Q130 -135 119 -126L140 -129Q100 -118 81 -117L86 -120Z M43 -105L100 -119L72 -110Z',
      night ? '#7cadd4' : '#fffef5');
    ctx.restore();
    for (const [px,py,s] of [[-151,-39,3],[-111,-156,2.6],[8,-175,4.3],[144,-81,4.8],[112,-172,2.6],[-3,-113,3.8]]) {
      star(px, py + 2 * Math.sin(breeze + px), s * (1 + .3 * Math.sin(breeze * 2 + py)), gold);
    }
    if (night) {
      const u = (breeze % 5.7) / 5.7;
      if (u < .21) {
        const path = u / .21;
        ctx.translate(-12 - 103 * path, -206 + 68 * path);
        ctx.globalAlpha *= Math.sin(Math.PI * path);
        fill('M0 -1L59 -39L1 1Z', '#ffedb3');
        star(0, 0, 4, '#fff8d6');
      }
    } else {
      for (const [px,py,s] of [[-105,-131,.75],[-81,-149,1],[-68,-137,.55]]) {
        ctx.save();
        ctx.translate(px + drift * 2, py + 2 * Math.cos(breeze + px));
        ctx.scale(s, s * (1 + .35 * Math.sin(3 * breeze + px)));
        fill('M-11 -2Q-4 -4 0 0Q1 -6 12 -7Q3 -5 0 3Q-5 -2 -11 -2', blue);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function dreams(t) {
    const fade = 1 - smooth(sleeping, -2.09, t);
    if (!fade) return;
    // Each breath lifts a hand-drawn Z. A stroke over the fur replaces
    // the next little puff with a heart.
    for (let i = 0; i < 3; i++) {
      const u = (breeze / 3.6 + i / 3 + .12) % 1;
      ctx.save();
      ctx.globalAlpha = fade * smooth(0,.14,u) * (1 - smooth(.75,1,u)) * (1 - pet);
      ctx.translate(-36 + 29 * u + 5 * Math.sin(6 * u), -115 - 72 * u - (1 - fade) * 15);
      ctx.rotate(-.19 + .28 * Math.sin(7 * u));
      ctx.scale(.48 + .87 * u, .48 + .87 * u);
      line('M-5 -6L5 -6L-5 6L6 6', night ? '#c6e6ff' : '#427db9', 2.7);
      ctx.restore();
    }
    if (pet > 0) {
      ctx.save();
      ctx.translate(-23 + 3 * Math.sin(breeze*3), -138 - 12 * (1 - pet) - 4 * Math.sin(breeze * 2));
      ctx.globalAlpha = pet * fade;
      ctx.rotate(-.18);
      ctx.scale(1 + .1 * Math.sin(breeze * 7), 1 + .1 * Math.sin(breeze * 7));
      fill('M0 9C-24 -5 -8 -17 0 -7C8 -17 24 -5 0 9Z', '#ff633e');
      line('M-8 -4Q-8 -7 -5 -7', '#fff6d4', 1.4);
      star(15,-11,4,'#ffba19');
      star(-17,5,2.6,'#ffba19');
      ctx.restore();
    }
  }

  // The butterfly is the visitor. It drifts to the pointer, and the kitten
  // follows it: with an ear in its sleep, then with its eyes, then its paw.
  const guest = {trail: []};
  // Where the paw meets the glass, as a fraction of the window.
  let contact;
  function greet() {
    Object.assign(guest, {x: 0, y: 0, until: 0, near: 0, dx: 0, dy: 0, vx: 0, vy: 0, reach: 0, swept: 0, met: false});
    guest.trail.length = 0;
    contact = {x: .5, y: .5};
  }

  // Keep every appointment in the drawing. The leash closes at both swats,
  // on the lid and at the pen, wherever the pointer happens to be.
  const takeoff = keystroke+.04;
  const hold = [
    [sleeping,1], [-2.24,1], [-1.70,.32], [-.40,.32], [0,.5], [.17,0], [.38,0], [.62,1],
    [1.90,1], [2.10,0], [2.50,0], [2.95,1], [touch,1], [blackout,0], [dawn+.12,0],
    [dawn+.45,1], [perch-.24,0], [takeoff+.08,0], [takeoff+.42,1], [signature-.22,0]
  ];
  const leash = t => sample(hold, t)[0];

  // A light spring carries the butterfly, so it overshoots a little and settles.
  function steer(t, path) {
    const near = guest.near = mix(guest.near, breeze * 1000 < guest.until ? 1 : 0, 1 - Math.exp(-6 * tick));
    // Hover beside the pointer, never underneath it.
    const s = mix(scale, nest.unit * .68, closeUp(t));
    const x = guest.x + (6 * Math.sin(2 * breeze) - 10) * s;
    let y = guest.y + (7 * Math.cos(2.7 * breeze) - 13) * s;
    if (t < -2) {
      // Leave the fur to the hand that strokes it, and circle above the ears.
      const across = (x - nest.x) / nest.unit / 122;
      const crown = nest.y - nest.unit * (48 + 86 * Math.sqrt(Math.max(0, 1 - across * across)));
      if (Math.abs(across) < 1 && y < nest.y + 22 * nest.unit) y = Math.min(y, crown);
    }
    const far = Math.hypot(x - path.x, y - path.y) || 1;
    // Over the steps and the sea it only leans towards the pointer. Beside
    // the sleeping kitten, and face to face, it comes all the way.
    const free = 1 - smooth(-2.24, -1.7, t) + smooth(2.62, 3, t) - smooth(touch, blackout, t);
    const reach = 92 * scale;
    const pull = near * mix(reach * Math.tanh(far / reach) / far, 1, free);
    guest.vx += (40 * (pull * (x - path.x) - guest.dx) - 9 * guest.vx) * tick;
    guest.vy += (40 * (pull * (y - path.y) - guest.dy) - 9 * guest.vy) * tick;
    guest.dx += guest.vx * tick;
    guest.dy += guest.vy * tick;
    const {trail} = guest;
    if (trail.at(-1)?.t === t) trail.pop();
    trail.push({t, x: guest.dx, y: guest.dy});
    while (trail[1]?.t < t - .5) trail.shift();
  }

  // The path it really flew, for the trail of light behind it.
  function stray(t) {
    const {trail} = guest;
    if (!trail.length) return {x: 0, y: 0};
    const i = trail.findIndex(p => p.t >= t);
    const b = trail.at(i), a = trail[i - 1] || b;
    const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t)) : 1;
    const free = leash(t);
    return {x: free * mix(a.x, b.x, u), y: free * mix(a.y, b.y, u)};
  }

  // Sample earlier positions along the flight path for the trail.
  function trail(t, left, bottom, unit, bug, view) {
    if (t < -1.7 || t > 3.2) return;
    ctx.save();
    // Let the trail thin out at the paw instead of drawing a line from
    // the kitten's whiskers to the escaping butterfly.
    const dodge = smooth(2.06, 2.29, t) - smooth(2.37, 2.78, t);
    const opacity = (1 - smooth(2.78, 3.2, t)) * (1 - .86 * dodge);
    const interval = mix(night ? .011 : .018, .005, dodge);
    let last = bug;
    for (let i = 1; i <= 19; i++) {
      const u = 1 - i / 20;
      const past = t - interval * i;
      if (past < -1.7) break;
      const p = insectPosition(past, left, bottom, unit, view);
      ctx.globalAlpha = opacity * (night ? .65 * u : .84 * (1 - dodge * (1 - u)));
      if (i % 4 === 0) star(p.x + Math.cos(i * 5 + t * 3) * 15 * scale,
        p.y + Math.sin(i + t * 4) * 14 * scale, u * 8 * scale, '#fff8b2');
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.lineWidth = scale * (night ? 2.5 : 5) * u;
      ctx.strokeStyle = i < 10 ? '#ffcc42' : '#fff4a5';
      ctx.stroke();
      last = p;
    }
    ctx.restore();
  }

  const curve = (a, c, b, u) => ({
    x: (1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * c.x + u * u * b.x,
    y: (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * c.y + u * u * b.y
  });

  function insectPosition(t, left, bottom, unit, view) {
    const path = chase(t, left, bottom, unit, view);
    const {x, y} = stray(t);
    return {...path, x: path.x + x, y: path.y + y, sway: .55 * leash(t) * Math.tanh(guest.vx / (520 * scale))};
  }

  // Where the butterfly is: around the kitten's head as it wakes, over the
  // steps, then beside the face.
  const waking = [
    [sleeping, -141, -52], [-2.15,-139,-54], [-1.88,-133,-97],
    [-1.53,-96,-140], [-1.31,-127,-155], [-1.01,-143,-103],
    [-.73,-125,-73], [-.60,-116,-78], [-.47,-124,-109],
    [-.32,-123,-132], [-.23,-131,-135]
  ];
  const climb = [
    [0, .75, 103], [.18, .55, 84], [.29, .584, 39], [.32, .617, 54], [.43, .84, 104],
    [.66, 1.14, 161], [.94, 1.61, 117], [1.20, 1.95, 142],
    [1.44, 2.64, 104], [1.68, 2.51, 85], [1.82, 2.59, 69],
    // Dip, bank past the open toes, then climb on the next wing beat.
    [2.05, 2.81, 136], [2.18, 2.93, 136], [2.27, 2.995, 115],
    [2.31, 3.07, 109], [2.347, 3.174, 115], [2.43, 3.46, 166], [2.52, 3.54, 185],
    [2.68, 3.60, 95]
  ];
  const cheek = [
    [2.64,-142,-160],[2.86,-125,-99],[3.06,-139,-133],
    [3.28,-122,-164],[3.58,-117,-146],[3.87,-124,-126],
    [4.18,-125,-135],[4.42,-132,-106],[4.62,-125,-125],[4.99,-136,-176]
  ];

  function chase(t, left, bottom, unit, view) {
    if (t < 0) {
      const idle = 1 - smooth(-2.26, -1.84, t);
      waking[11] = [0, -stride*.75, -rise*.75 - (night ? 117 : 103)];
      const [x, y] = sample(waking, t);
      return {
        x: left + (3 * stride + x + idle * (9 * Math.sin(2 * breeze) - pet * 5)) * unit,
        y: bottom + (3 * rise + y + idle * (12 * Math.cos(2.7 * breeze) - 18 * pet)) * unit,
        hop: 0, lean: 0, pen: 0
      };
    }
    const [ahead, up] = sample(climb, t);
    // Keep the same sliver of paper between the wing and paw on short stairs.
    const pass = smooth(1.96, 2.25, t) - smooth(2.38, 2.66, t);
    const narrow = (1 - wide) * pass;
    const drift = night ? (1 - pass) * scale : 0;
    const hover = {
      x: left + ((3 - ahead) * stride - 12 * narrow) * unit + 6 * Math.sin(11 * t) * drift,
      y: bottom + ((3 - ahead) * rise - up + 15 * narrow) * unit - (8 + 6 * Math.cos(14 * t)) * drift
    };
    if (view) {
      // The wing banks round the far ear and comes to rest just beyond
      // the cheek. Leave a clear line between the eyes and the viewer.
      const p = onPaper(view, (hover.x - left) / unit, (hover.y - bottom) / unit);
      const [px,py] = sample(cheek, t);
      const q = onPaper(view,px,py);
      const turn = smooth(2.64,2.84,t);
      const margin = Math.min(width*.083,40*scale);
      hover.x = mix(p.x,Math.max(margin,q.x),turn);
      hover.y = mix(p.y,Math.max(home.clearance,q.y),turn);
    }
    return {...hover, pen:0, hop:0, lean:0};
  }

  // A quick lift off the lid, a long glide, then a smaller climb into
  // the first stroke. The offsets are relative to the flight, not the page.
  const flight = [
    // Seconds aloft, distance along the route, sideways drift, lift
    [0,    0,    0,    0],
    [.23, .11, -.69,  .82],
    [.47, .28, -.80, 1],
    [.86, .55,  .32,  .34],
    [1.09,.72,  .23, -.22],
    [1.37,.89, -.17, -.24],
    [signature-takeoff,1,0,0]
  ];

  // The same visitor comes out of the light, alights on the laptop, then
  // carries the keystroke all the way to the underline. Follow the moving
  // print while perched and land on the actual lettering in either language.
  function sign(t) {
    const path = route(t);
    const {x, y} = stray(t);
    return {...path, x: path.x + x, y: path.y + y};
  }

  function route(t) {
    const [start,end] = home.pen;
    const pen = smooth(signature,signature+.33,t);
    const hop = smooth(signature+.33,signature+.52,t);
    let point;
    if (hop>0) {
      const bend = {x:Math.max(end.x,home.rayX)+14*scale, y:(end.y+home.rayY)/2};
      point = curve(end,bend,{x:home.rayX,y:home.rayY},hop);
    } else if (t>=signature) {
      point = {x:mix(start.x,end.x,pen), y:mix(start.y,end.y,pen)-Math.sin(pen*Math.PI)*3*scale};
    } else {
      // Carry the camera's velocity for just the first wing beat. Once
      // airborne, the butterfly no longer follows the receding computer.
      const air = night ? 0 : Math.max(0,t-takeoff);
      const view = coastLens(air ? takeoff+.055*(1-Math.exp(-air/.055)) : t);
      const [lx,ly] = home.lid;
      const [dx,dy] = t<perch ? sample(home.approach,t) : [0,0];
      const x = view.left+(lx+dx)*view.unit;
      const y = view.top+(ly+dy-(night?8:4))*view.unit;
      if (air) {
        const [u,sway,lift] = sample(flight,air);
        // Leave room around the kitten's ear on the tall print.
        const span = home.mobile ? width*.145 : Math.min(46*scale,.15*Math.abs(x-start.x));
        point = {
          x:mix(x,start.x,u) + span*sway,
          y:mix(y,start.y,u) - Math.min(34*scale,.14*Math.abs(y-start.y))*lift
        };
      } else if (night) {
        const u = smooth(takeoff,signature,t);
        const arc = Math.sin(u*tau)*Math.sin(u*Math.PI);
        const bow = Math.sin(u*Math.PI);
        point = home.mobile ? {
          x:mix(x,start.x,u)-width*(.073*arc+.057*bow),
          y:mix(y,start.y,u)
        } : {
          x:mix(x,start.x,u)-scale*(41*arc+70*bow),
          y:mix(y,start.y,u)-scale*(61*arc+12*bow)
        };
      } else point = {x,y};
    }
    const rest = night
      ? smooth(perch-.18,perch+.08,t)-smooth(keystroke-.09,keystroke+.14,t)
      : smooth(perch-.22,perch,t)-smooth(keystroke+.02,keystroke+.26,t);
    return {...point,pen,hop,rest,lean:smooth(signature-.10,signature+.02,t)*(1-hop)};
  }

  function leaveCoast(t) {
    steer(t, route(t));
    const bug = sign(t);
    const rise = smooth(dawn,dawn+.29,t);
    const fly = smooth(keystroke,signature-.12,t);
    const size = rise*mix(1.50*coastLens(t).unit/scale,1,fly);
    const trail = smooth(keystroke+.09,keystroke+.51,t)-smooth(signature-.09,signature+.24,t);
    ctx.save();
    if (trail) {
      // Taper a single pen stroke through the recent path. The glints are
      // spaced in time, so they hang in the air as the wing accelerates.
      let last = bug;
      for (let i=1;i<=30;i++) {
        const past = t-.015*i;
        if (!night && past<takeoff) break;
        const p = sign(Math.max(keystroke,past));
        const u = 1-i/31;
        ctx.globalAlpha = u*trail;
        ctx.beginPath();
        ctx.moveTo(last.x,last.y);
        ctx.lineTo(p.x,p.y);
        ctx.lineWidth = scale*(.55+2.1*u);
        ctx.strokeStyle = night ? '#fff1a4' : '#ffb629';
        ctx.stroke();
        if (i%7===1) star(p.x+8*scale*Math.cos(i),p.y+13*scale*Math.sin(i*2+t),5.6*scale*u,'#fff2a1',t);
        last = p;
      }
    }
    ctx.globalAlpha = 1;
    if (size>0) {
      ctx.translate(bug.x,bug.y);
      ctx.scale(size,size);
      if (night) firefly(t,{...bug,x:0,y:0});
      else butterfly(t,{...bug,x:0,y:0});
    }
    ctx.restore();
    return bug.pen && mix(.017,.975,bug.pen)+.025*bug.hop;
  }

  // Match the free-running wing beat to the chase without a phase jump.
  function flutter(t, frequency, offset = 0) {
    const beat = Math.sin(t * frequency + offset);
    return t >= -1.25 ? beat : mix(Math.sin(breeze * frequency + offset), beat, smooth(-1.7, -1.25, t));
  }

  // The glowing abdomen is the point the kitten watches and the tip of the pen.
  function firefly(t, position) {
    const light = .5 + .5 * flutter(t, 7.6, -.4);
    const writing = smooth(signature-.27, signature+.03, t);
    const fade = 1 - smooth(signature+.46, duration, t);
    if (!fade) return;
    ctx.save();
    ctx.translate(position.x, position.y);
    const sizeOnPaper = mix(scale, nest.unit * .68, closeUp(t));
    ctx.scale(sizeOnPaper, sizeOnPaper);

    const radius = (39 + 20 * light) * (1 - .35 * writing);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius);
    glow.addColorStop(0, '#ffffb2');
    glow.addColorStop(.18, '#ffed66b0');
    glow.addColorStop(.45, '#ffce452f');
    glow.addColorStop(1, '#ffb42700');
    ctx.globalAlpha = fade * (.66 + .34 * light);
    oval(0, 0, radius, radius, glow);

    const size = 1 - writing;
    if (size > 0) {
      ctx.save();
      ctx.globalAlpha = size;
      ctx.rotate(-.42 + .28 * flutter(t, 9) + .88 * pulse(t, 2.84, .38));
      ctx.scale(size, size);
      line('M-2 -13 Q-4 -19 -8 -18 M2 -13 Q4 -19 8 -18', '#ffe896', 1.3);
      oval(0, -7, 4.9, 6.2, '#f7a646');
      oval(0, -12, 4.2, 3.8, ink);
      oval(-1.5, -13, .95, .95, '#fffce1');
      const beat = mix(.5 + .5 * flutter(t, 53),.96,position.rest || 0);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.translate(2, -8);
        ctx.rotate(-.93 + .88 * beat);
        fill('M0 0 C4 -4 17 -6 17 -1 Q16 5 0 0Z', '#c9f8ffe0');
        line('M0 0 Q10 -6 16 -2', '#fffce1', 1);
        ctx.restore();
      }
      ctx.restore();
    }
    // Let just the light trace the signature and dissolve into the three rays.
    const bulb = (6.4 + 1.45 * light) * (1 - .41 * writing) * fade;
    ctx.globalAlpha = fade;
    oval(0, 0, bulb, bulb * 1.1, '#ffcf38');
    oval(0, -.6, bulb * .8, bulb * .83, '#fffda1');
    oval(-.7, -.8, bulb * .46, bulb * .48, '#ffffed');
    ctx.restore();
  }

  // Print each wing once, at the scale of the original illustration.
  // Take the orange and the gold, grain included, from the mug and sun.
  function paintedWing(gold) {
    return still(40,56,c => {
      c.setTransform(2,0,0,2,3,38);
      const shape = new Path2D('M0 0C.6-6 6-16 13.4-16.8Q16.6-17 15.8-12.9Q15.6-11 14.7-10Q14.4-6.9 9-4C13-4 15.2-1.3 13.4 1.8Q13.1 3.7 11.4 4.1Q9.7 6.4 7 5.5Q3 5.3 0 0Z');
      c.save();
      c.clip(shape);
      if (gold) c.drawImage(panorama,1070,176,42,50,-1,-18,19,25);
      else c.drawImage(panorama,1400,676,41,44,-1,-18,19,25);
      const shade = c.createLinearGradient(0,2,12,-14);
      shade.addColorStop(0,'#a3390cbd');
      shade.addColorStop(.5,gold?'#ff96104d':'#ffc01442');
      shade.addColorStop(1,gold?'#ffbc1400':'#ffce36a6');
      c.fillStyle = shade;
      c.fillRect(-1,-18,19,25);
      c.fillStyle = '#60311dd9';
      c.fill(new Path2D('M8-15Q16-18 12-11Q15-12 13-8L15-10L18-18Z M4 4Q10 6 14 0L14 6H4Z'));
      c.fillStyle = '#773816ab';
      c.fill(new Path2D('M0 0Q3-10 11-14Q5-10 0 0M.6-.6Q5-6 13-10Q5-5 1 0M0 0Q5-5 10-4Q5-4 0 0M1 0Q7-2 13-1Q7-1 1 0M2 1L10 4L3 2Z'));
      c.fillStyle = '#fff0ab';
      c.fill(new Path2D('M2-4Q6-13 11-14Q6-11 2-4M3 .3Q8-1 12-.6Q8-.3 3 .3M6 4Q10 5 12 2Q11 5 6 4'));
      for (const [x,y,r] of [[13.8,-14.6,1],[14.6,-12.4,.58],[11,-12,.73],[12.1,-7.8,.52],[11,2.2,.8]]) {
        c.beginPath();
        c.ellipse(x,y,r,r*.69,-.74,0,tau);
        c.fill();
      }
      c.restore();
      c.lineWidth = .66;
      c.strokeStyle = '#56321c';
      c.stroke(shape);
    });
  }

  function butterfly(t, position) {
    const size = 1 - smooth(signature+.42, duration, t);
    if (!size) return;
    ctx.save();
    ctx.translate(position.x, position.y);
    const rest = position.rest || 0;
    const detail = t>=blackout && scenery ? 1-smooth(keystroke+.48,signature-.82,t) : 0;
    const s = size * mix(scale, nest.unit * .68, closeUp(t)) * (1.25 + mix(.17,.04,detail) * flutter(t, 11)*(1-rest));
    // Lean into the stroke while writing, then settle at the angle of the rays.
    const bank = .34 * pulse(t, 2.29, .13) - .25 * pulse(t, 2.43, .13);
    const lift = flutter(t,8);
    let tilt = -.53 + lift * .35 - bank + position.lean * .5 + position.hop * 1.3 + (position.sway || 0);
    if (t>=dawn && t<signature && rest<1) {
      // Bank a little ahead of the turn, without pitching headfirst on descent.
      const a = sign(t-.06), b = sign(Math.min(signature,t+.14));
      const heading = (b.x-a.x)/Math.hypot(b.x-a.x,b.y-a.y,9*scale);
      tilt = mix(.75*heading+.09*lift,tilt,smooth(signature-.29,signature,t));
    }
    const beat = .75+.25*flutter(t,35);
    ctx.rotate(mix(tilt,-1.44,rest));
    ctx.scale(s, s);
    // As the painting recedes, return to the little mark that signs the page.
    if (detail<1) {
      ctx.save();
      ctx.globalAlpha = 1-detail;
      ctx.scale(beat,1);
      line('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0 M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', '#fff7d6', 3);
      fill('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0Z', '#ff9814');
      fill('M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', '#ffbf10');
      ctx.restore();
    }
    if (detail) {
      // The feet stay on the sloping lid while the two wings fold upright.
      const [far,near] = scenery.wings ??= [paintedWing(true),paintedWing(false)];
      if (rest) {
        ctx.globalAlpha = rest;
        oval(-3.4,.7,.67,5.9,'#68330946');
        line('M-.3-2L-1.3-3.6L-3.4-4.4M0-1L-3.4-.4M0 0L-1.5 2L-3.4 3.8','#39261b',.44);
      }
      ctx.globalAlpha = smooth(0,.8,detail);
      ctx.imageSmoothingQuality = 'medium';
      ctx.save();
      ctx.scale(mix(beat,1,rest),1);
      ctx.rotate(mix(-.30,.16+.06*lift,rest));
      ctx.scale(.94,.94);
      ctx.drawImage(far,-1.5,-19,20,28);
      ctx.restore();
      // Tuck the near wing against the far one as it turns edge-on.
      const span = mix(-.94,.98,rest);
      ctx.save();
      ctx.globalAlpha *= smooth(.025,.22,Math.abs(span));
      ctx.scale(mix(beat,1,rest),1);
      ctx.rotate(mix(-.14,.74+.15*lift,smooth(0,.58,rest)));
      ctx.scale(span,mix(.92,1,rest));
      ctx.drawImage(near,-1.5,-19,20,28);
      ctx.restore();
      line(`M0-3Q-1-8 ${-6+7*rest} ${-10-3*rest}M0-3Q1-9 5-11`,'#3b2519',.49);
      fill('M0-4Q2.4-2 .3 5Q-.4 6-1-1Q-1.4-3 0-4','#402416');
      oval(0,-3.6,1.15,1.23,'#33221a');
      oval(.42,-4,.44,.29,'#ffe198');
    }
    ctx.restore();
  }

  function selectCoast() {
    night = page.hasAttribute('data-night');
    const landscape = coastArtwork(night);
    if (panorama.getAttribute('src') !== landscape) panorama.src = landscape;
    const scene = coastArtwork(night, portraitCoast.matches);
    if (coverArt.getAttribute('src') !== scene) {
      releaseCoast();
      coverArt.decoding = 'async';
      coverArt.src = scene;
    }
    return scene;
  }

  function measure() {
    hero.style.removeProperty('transform');
    const scene = selectCoast();
    if (!scenery) prepareCoast(scene);
    paper = getComputedStyle(stage).getPropertyValue('--sheet').trim();
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(devicePixelRatio, 2, 2400 / Math.max(width, height));
    if (canvas.width !== Math.round(width * density)) canvas.width = Math.round(width * density);
    if (canvas.height !== Math.round(height * density)) canvas.height = Math.round(height * density);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    scale = Math.min(height / 750, Math.max(width / 1320, Math.min(width / 550, height / 920)));
    wide = smooth(560, 1210, width / scale);
    // In landscape, leave wider paper margins around the complete flight of steps.
    scale *= mix(.96, .86, wide);
    stride = mix(225, 240, wide);
    rise = mix(108, 87, wide);
    const zoom = Math.min(width / 358, height / 398, 3.6);
    nest = {x: width / 2, y: height / 2 + 74 * zoom, unit: zoom, sunX: 107, sunY: -165};
    // The native buttons sit over their actual drawings, including after rotation.
    const diameter = Math.max(44, zoom * 77);
    skyButton.title = skyButton.getAttribute('aria-label');
    Object.assign(skyButton.style, {
      left: nest.x + nest.sunX * zoom + 'px', top: nest.y + nest.sunY * zoom + 'px',
      height: diameter + 'px', width: diameter + 'px'
    });
    Object.assign(wakeButton.style, {
      left: nest.x + 'px', top: nest.y - zoom * 120 + 'px',
      height: zoom * 142 + 'px', width: Math.max(174, 229 * zoom) + 'px'
    });

    // Coordinates measured in the four original paintings. Both CSS backgrounds
    // sit on the bottom of .coast, including the masked section of the portrait.
    const mobile = portraitCoast.matches;
    const bounds = coast.getBoundingClientRect();
    const ray = document.querySelector('.rays').getBoundingClientRect();
    const px = bounds.width / (mobile ? 1024 : 1983);
    // Frame the whole vignette, from the sail to the end of the tail.
    // A taller browser should gain sky, never a tighter crop on the kitten.
    const artHeight = mobile ? 1536 : 793;
    const field = mobile ? 896 : mix(1040,1250,smooth(.9,1.44,width/height));
    const unit = Math.max(px,Math.min(width/field,height/(mobile ? 935 : 748),1.38*Math.max(1,px)));
    const coastZoom = unit/px;
    const cx = mobile ? 512 : 1297;
    const left = Math.max(bounds.width*(1-coastZoom),Math.min(0,bounds.width*.5-cx*unit));
    // Keep the print on its original paper, including the wavy lower edge.
    const bottom = mobile ? height*.5+456*unit : height*.55+415*unit;
    const startBottom = Math.min(bounds.bottom*coastZoom,height*1.01,bottom);
    home = {
      bottom: bounds.bottom, px, mobile, artHeight, zoom: coastZoom, left, base: startBottom,
      lid: mobile ? [280,1197] : [1174,520], paw: mobile ? [391,1348] : [1296,672],
      approach: night ? [
        [dawn,25,-68], [dawn+.32,-39,-96], [dawn+.68,-79,-48],
        [dawn+.89,-56,-39], [perch,0,0]
      ] : [
        [dawn,25,-68], [dawn+.25,-26,-97], [dawn+.46,-66,-73],
        [dawn+.66,-41,-48], [dawn+.90,8,-33], [perch,0,0]
      ],
      clearance: stage.querySelector('.audio').getBoundingClientRect().bottom + 26 * scale,
      rayX: ray.left + ray.width / 2,
      rayY: ray.top + ray.height / 2,
      pen: underline()
    };
  }

  // Ends of the main stroke of the 120 × 18 #underline symbol, as `.name .stroke`
  // places it. Pinning two empty spans to the name gives screen points that follow
  // the tilted, skewed lettering exactly.
  function underline() {
    const name = document.querySelector('.name');
    const pins = [['-1.17%', '-.035em'], ['104.25%', '.023em']].map(([left, bottom]) => {
      const pin = document.createElement('span');
      pin.style.cssText = `position:absolute;left:${left};bottom:${bottom}`;
      return pin;
    });
    name.append(...pins);
    const points = pins.map(pin => {
      const {left: x, top: y} = pin.getBoundingClientRect();
      return {x, y};
    });
    for (const pin of pins) pin.remove();
    return points;
  }

  // Bank on the leap, swing round the kitten, then ease to an absolute
  // stop before the paw covers the lens.
  const camera = [
    // seconds, focus x/y, field width/height, horizon, roll
    [1.55,     -18, -66,      620, 849,         .392,     0],
    [1.96,     -23, -58,      544, 769,         .458,     2],
    [2.13,     -14, -72,      470, 552,         .389,    -3],
    [2.318,    -16, -79,      381, 386,         .371,    -7],
    [2.48,     -38, -64,      359, 403,         .432,    -4],
    [2.64,     -49, -57,      320, 364,         .501,     3],
    [2.73,     -53, -56,      314, 342,         .523,     3],
    [2.91,     -49, -73,      310, 311,         .510,    -1],
    [3.11,     -36, -87,      266, 290,         .502,    -2],
    [3.32,     -44, -91,      215, 263,         .488,     0],
    [3.53,     -44, -91,      211, 258,         .488,     0],
    [3.81,     -49,-101,      198, 235,         .48,      0],
    [touch,    -54,-108,      164, 202,         .48,      0],
    [blackout,-54,-108,      164, 202,         .48,      0]
  ];
  function viewAt(t, x, y, unit) {
    const [dx, dy, w, h, horizon, roll] = sample(camera, t);
    const move = smooth(1.55, 2.38, t);
    const r = mix(unit, Math.min(width / w, height / h), move);
    const angle = roll * rad;
    const c = Math.cos(angle), s = Math.sin(angle);
    const pan = smooth(2.17,2.69,t) - orbit(t);
    const tx = width * (.5 + mix(.045,.126,wide)*pan) - r * (dx * c - dy * s);
    const ty = height * horizon - r * (dx * s + dy * c);
    return {x:mix(x,tx,move), y:mix(y,ty,move), r, angle, c, s};
  }

  function onPaper(view, x, y) {
    return {
      x: view.x + view.r * (view.c * x - view.s * y),
      y: view.y + view.r * (view.s * x + view.c * y)
    };
  }

  function glow(x, y, r, center, edge, c = ctx) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, center);
    g.addColorStop(.37, edge);
    g.addColorStop(1, edge.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Everything behind the drawing. Eleven washes as large as the window make
  // up the sky, and none of them has a hard edge. While it brightens, paint it
  // at half size. Once it holds still, paint it once and keep the picture.
  const backdrop = document.createElement('canvas');
  const air = backdrop.getContext('2d', {alpha: false});
  let hung;
  function background(t) {
    if (t <= 1.83) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
      return;
    }
    const settled = t >= 3.24, k = settled ? 1 : 2;
    const w = Math.ceil(canvas.width / k), h = Math.ceil(canvas.height / k);
    const picture = settled && [w, h, night].join();
    if (!settled || hung !== picture) {
      if (backdrop.width !== w || backdrop.height !== h) {
        backdrop.width = w;
        backdrop.height = h;
      }
      air.setTransform(canvas.width / k / width, 0, 0, canvas.height / k / height, 0, 0);
      light(air, t);
      hung = picture;
    }
    ctx.drawImage(backdrop, 0, 0, w * k * width / canvas.width, h * k * height / canvas.height);
  }

  // The open sky picks up colour in the direction of flight. The light
  // stays further back than the treads as the camera swings round.
  function light(ctx, t) {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
    const u = smooth(1.83, 3.24, t);
    const d = Math.max(width, height);
    const x = width * (.12 + .27 * u), y = height * (.1 + .25 * u);
    ctx.save();
    ctx.globalAlpha = u;
    ctx.fillStyle = night ? wash(0,height,'#061a3a','#225983') : wash(0, height, '#6ec6ec', '#fff4ca');
    ctx.fillRect(0, 0, width, height);
    if (night) glow(x, y, d * .57, '#5483a6', '#2f699c', ctx);
    else glow(x, y, d * .68, '#fffef6', '#fff4c8', ctx);
    ctx.translate(x, y);
    ctx.rotate(-.39 + .16 * u);
    ctx.scale(d, d);
    for (let i = 0; i < 9; i++) {
      ctx.rotate(.112 + .046 * Math.sin(i * 3));
      ctx.fillStyle = night ? '#ffffff09' : '#ffffff26';
      ctx.beginPath();
      ctx.moveTo(0, -.034);
      ctx.lineTo(.043 + .07 * (i % 3), 1);
      ctx.lineTo(.014, 1);
      ctx.fill();
    }
    ctx.restore();
  }

  // Two banks of high cloud move behind the camera's point of interest.
  // The ones close to the sill run by first, with the gulls further out.
  function wind(t) {
    const amount = smooth(2.08,2.75,t);
    if (!amount) return;
    const sweep = orbit(t);
    const drift = (t-2.5)*.025;
    const unit = Math.min(height/625, width/720);
    ctx.save();
    for (const [x,y,z,size] of [[.21,.22,.31,.68],[.12,.42,.67,.93],[.66,.14,.48,1],
      [1.26,.28,.44,1.12],[1.58,.63,.75,1.38],[.42,.78,.43,.69]]) {
      ctx.save();
      ctx.translate(width*(x - z*sweep + drift),height*(y - .05*sweep));
      ctx.scale(size*unit,size*unit);
      ctx.rotate(-.10);
      ctx.globalAlpha = (night ? .15 : .74)*amount;
      fill('M-152 12L-89 6L-95 4L-61 2Q-54-8-33-7Q-22-20-2-13Q9-20 21-16Q52-61 89-31Q93-37 107-33Q89-30 83-25L121-29L86-22L95-22L64-15L71-14L16-6L32-10Z M-48 6L23-3L12 0Z',night ? '#90d4ff' : '#fffef7');
      fill('M-79-3L-24-12L-34-9ZM-9-19L57-30L17-21ZM45-38L124-48L109-44Z','#fffce9');
      ctx.restore();
    }
    if (night) {
      for (let i=0; i<46; ++i) {
        const x = ((i*.618+1-.30*sweep)%1)*width;
        const y = (.44+.37*Math.sin(i*84.8)-.07*sweep)*height;
        ctx.globalAlpha = amount*(.55+.32*Math.sin(5*t+i));
        star(x,y,(i%6===0?7:3)*unit,'#ffdf9b');
      }
    } else {
      for (let j=0;j<3;j++) {
        ctx.save();
        ctx.globalAlpha = amount*.78;
        ctx.translate((1.03-.30*sweep+.048*j+.11*drift)*width,(.19-.046*sweep+(j===1?-.034:j*.019))*height);
        ctx.scale(unit*(1-j*.16),unit*(.94+.34*Math.sin(t*6+j*4)));
        fill('M-16-3Q-7-6 0-1Q4-9 16-10Q4-6 0 3Q-6-3-16-3','#235374');
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // The point in the paw stays still across the cut. Draw out its reflection
  // along the waterline, then let the light resolve into the visitor's wings.
  function pawWindow(t) {
    const light = smooth(touch+.11,blackout+.055,t);
    const open = smooth(blackout+.025,blackout+.88,t);
    const unit = Math.min(width,height);
    const turn = -.32*(1-smooth(blackout,dawn+.23,t));
    const flash = light*(1-smooth(blackout+.035,dawn+.33,t));
    ctx.save();
    // Open the waterline around the glint as it settles onto the wing.
    const wing = t>=blackout ? sign(t) : null;
    const drift = smooth(blackout,dawn+.17,t);
    const x = wing ? mix(width*contact.x,wing.x,drift) : width*contact.x;
    const y = wing ? mix(height*contact.y,wing.y,drift) : height*contact.y;
    ctx.translate(x,y);
    if (t >= blackout) {
      const air = smooth(blackout,blackout+.28,t);
      ctx.save();
      ctx.transform(width, -unit*.075, 0, height, 0, 0);
      ctx.scale(.15+1.04*Math.sqrt(open),.009+open*.84);
      // By day the dark turns to the blue of the sea as it lifts. Plain
      // navy would leave a grey cast on the cream paper.
      const day = night ? 0 : smooth(.16,.7,open);
      const dusk = (r,g,b,a) => `rgba(${mix(r,24,day)},${mix(g,132,day)},${mix(b,214,day)},${a})`;
      const veil = ctx.createRadialGradient(0,0,0,0,0,1);
      veil.addColorStop(0,dusk(9,28,57,0));
      veil.addColorStop(.33,dusk(8,33,61,.1));
      veil.addColorStop(.68,dusk(6,25,50,.67));
      veil.addColorStop(1,dusk(2,10,27,1));
      ctx.globalAlpha = 1-smooth(.35,1,open);
      ctx.fillStyle = veil;
      ctx.fillRect(-5,-69,10,138);
      ctx.restore();
      ctx.fillStyle = '#000';
      ctx.globalAlpha = 1-air;
      ctx.fillRect(-x,-y,width,height);
      // Broken strokes rather than a solid line across the picture.
      const shimmer = smooth(0,.075,open)*(1-smooth(.15,.68,open));
      if (shimmer) {
        for (let i=1; i<=56; i++) {
          const u = seed(i*.611)*2-1;
          const x = u*width*(.14+.76*open);
          const y = unit*((seed(i*.413)-.5)*(.046+.18*open)-.075*x/width);
          const w = (.006+.058*seed(i*.731))*unit;
          ctx.globalAlpha = shimmer*(1-u*u)*(.33+.55*seed(i*.276));
          oval(x,y,w,unit*(.0006+.0018*seed(i*.198)),i%4 ? '#fff2bc' : '#83dbff',-.075);
        }
      }
    }
    if (flash) {
      ctx.globalAlpha = flash;
      glow(0,0,unit*.34,'#fff4daee','#56d5ff3f');
      if (guest.met) {
        // A high five throws a ring of rays off the glint.
        const out = smooth(touch+.11,blackout+.22,t);
        ctx.save();
        ctx.globalAlpha = flash*(1-smooth(.62,1,out));
        for (let i=0;i<12;i++) {
          ctx.rotate(tau/12);
          ctx.save();
          ctx.translate(unit*(.055+.15*out),0);
          const k = unit*.0024*(i%2 ? 1 : .66)*(1.15-.6*out);
          ctx.scale(k,k);
          fill('M0 0Q13-4.4 30 0Q13 4.4 0 0Z',i%2 ? '#ffc52b' : '#fff3c9');
          ctx.restore();
        }
        ctx.restore();
      }
      const size = light * unit * .058 * (1-.87*smooth(blackout,dawn+.3,t));
      ctx.rotate(turn);
      star(0,0,size*1.52,'#ffde86');
      star(0,0,size*1.12,'#fffdf5',Math.PI/4);
      star(0,0,size*.83,'#ffb638');
      star(0,0,size*.61,'#fffef5');
      ctx.rotate(.18*(1-smooth(blackout,dawn,t))-.075*open);
      const length = .42*unit*light;
      const rim = ctx.createLinearGradient(-length,0,length,0);
      rim.addColorStop(0,'#ffe49500');
      rim.addColorStop(.5,'#fffbdc');
      rim.addColorStop(1,'#ffe49500');
      oval(0,0,length,unit*.002,rim);
    }
    ctx.restore();
  }

  const seed = v => v - Math.floor(v);
  // The coast is one illustration, with a different crop on phones. Work
  // in its native pixels so the paws and eyes stay registered during the dolly.
  const weather = document.createElement('canvas');
  weather.style.cssText = 'position:absolute;bottom:0;left:0;width:100%;pointer-events:none';
  const brush = weather.getContext('2d');
  let scenery;
  let preparing;

  function releaseCoast(keepPrint = false) {
    pauseHome();
    idle = null;
    hero.style.removeProperty('transform');
    hero.style.removeProperty('transform-origin');
    weather.style.opacity = 0;
    if (!keepPrint) {
      weather.remove();
      weather.width = weather.height = 0;
      scenery = null;
    }
    preparing = null;
  }

  // Prepare the masks during the opening shot, well before the first
  // glint. Replays and rotations can supersede either pending decode.
  function betweenFrames() {
    return new Promise(resolve => {
      if (window.requestIdleCallback) window.requestIdleCallback(resolve,{timeout:180});
      else requestAnimationFrame(() => setTimeout(resolve,0));
    });
  }

  async function prepareCoast(scene) {
    if (preparing===scene) return;
    preparing = scene;
    const session = controls?.signal;
    const images = Promise.all([coverArt.decode(),panorama.decode()]);
    if (session && !wakeButton.hidden) waitForCover(images);
    try {
      await images;
    } catch (error) {
      if (!session?.aborted && preparing===scene) {
        preparing = null;
        console.warn('Cover detail unavailable',error);
      }
      return;
    }
    await betweenFrames();
    if (session?.aborted || scenery || preparing!==scene) return;
    const print = scenery = cutCoast();
    if (!session) return syncHome();
    // Avoid a single burst of decoding, mask work and rasterization on
    // the first paint. A late download can still use the on-demand path.
    await betweenFrames();
    if (session.aborted || print!==scenery || time>=blackout) return;
    if (night) print.cone = cutBeam();
    pigment(false,true);
    // Warm a few small wave frames at a time. Keep the same cache if a
    // late download makes the first visible swell arrive during warmup.
    const foam = print.foam = cutBreaker();
    for (let i=0; i<48; i+=4) {
      await betweenFrames();
      if (session.aborted || print!==scenery || time>=blackout) return;
      for (let j=i; j<i+4; j++) foam(j);
    }
    await betweenFrames();
    if (session.aborted || print!==scenery || time>=blackout) return;
    // Let the browser composite the first coast frame behind the opaque
    // drawing, before the aperture starts to open.
    animatePrint(dawn);
  }

  function sheet(w,h,draw) {
    const tile = document.createElement('canvas');
    tile.width = w;
    tile.height = h;
    draw?.(tile.getContext('2d'));
    return tile;
  }

  // A finished picture draws faster than a canvas that could still change.
  function still(w,h,draw) {
    const tile = window.OffscreenCanvas && new OffscreenCanvas(w,h);
    const c = tile?.getContext('2d');
    if (!c) return sheet(w,h,draw);
    draw(c);
    return tile.transferToImageBitmap();
  }

  // Leave a softly feathered edge on the patches of paper that slip
  // behind the fur. No pixel readback, including on a file:// preview.
  function cutout(c,path,blur) {
    c.globalCompositeOperation = 'destination-in';
    c.filter = 'blur('+blur+'px)';
    c.fillStyle = '#000';
    c.fill(path);
    c.filter = 'none';
    c.globalCompositeOperation = 'source-over';
  }

  function cutCoast() {
    const {mobile} = home;
    const w = coverArt.naturalWidth, h = coverArt.naturalHeight;
    const lid = new Path2D(mobile
      ? 'M152 1192Q150 1179 163 1181L291 1199Q303 1201 306 1210L369 1389Q375 1406 357 1405L229 1371Q223 1369 220 1361Z'
      : 'M1051 517Q1049 507 1062 506L1184 522Q1193 523 1197 533L1254 696Q1259 711 1242 711L1120 686Q1114 685 1111 678Z');
    // On the moonlit portrait the mug overlaps the keyboard and the handle
    // is narrower. Use its own outline for both the cutout and the foreground.
    const cup = new Path2D(!mobile
      ? 'M1372 659C1374 641 1463 640 1465 658L1464 670C1502 660 1501 718 1460 724L1455 731Q1420 748 1375 730Z M1464 683L1461 711C1486 702 1483 672 1464 683Z'
      : night
        ? 'M492 1346C492 1324 598 1323 599 1346Q599 1350 594 1354L594 1357C614 1349 633 1361 632 1381Q631 1418 591 1422C588 1447 501 1449 494 1421L493 1351Q492 1349 492 1346Z M594 1375C604 1362 620 1370 619 1383Q617 1408 593 1410Z'
        : 'M524 1346C525 1325 616 1320 620 1345L620 1358C671 1343 673 1410 619 1412L615 1425Q591 1447 531 1429Z M621 1372L620 1398C651 1395 653 1361 621 1372Z');

    return {w,h,cup,lid,sky:cutSky(),boat:cutSail()};
  }

  // A small piece of the distant ridge is exposed when the scarf lifts.
  // Use the wide painting for the sky even in the closer portrait crop.
  function cutRidge(mobile) {
    const horizon = mobile ? 484 : 524;
    return sheet(272,230,c => {
      c.translate(-1430,-270);
      // The unobstructed left shoulder of the ridge is in the wide
      // print. Extend it between the same two contours in either crop.
      if (night) c.drawImage(panorama,240,200,630,295,1168,226,638,327);
      else {
        // Reflect the clear strip above the gulls to preserve its grain.
        c.save();
        c.translate(1168,238);
        c.transform(1,0,.26,1,0,0);
        for(let row=0;row<4;row++) {
          c.drawImage(panorama,1115,1,520,66,-168,0,849,72);
          c.translate(0,row%2 ? 0 : 144);
          c.scale(1,-1);
        }
        c.restore();
      }
      const layer = (draw,shape,soft) => {
        const strip = sheet(272,230,b => {
          b.translate(-1430,-270);
          b.save();
          draw((...args) => b.drawImage(panorama,...args),b);
          b.restore();
          cutout(b,new Path2D(shape),soft);
        });
        c.drawImage(strip,1430,270);
      };
      layer(blit => blit(1460,149,478,158,1166,179,620,199),
        'M1228 320L1452 246L1682 215L1725 293L1264 341Z',10);
      layer(blit => blit(1616,194,363,119,1289,278,436,108),
        'M1330 368L1508 319L1560 321L1640 289L1667 318L1535 364Z',6);
      layer((blit,b) => {
        b.translate(1168,horizon);
        b.transform(1,mobile?-.021:-.070,0,1,0,0);
        // The portrait ribbon lifts over a dark ridge at night. The lit
        // cliff under the lighthouse would leave a gold edge on the fabric.
        if (mobile && night) blit(0,566,224,71,0,-74,638,77);
        else blit(1749,414,224,71,0,-74,638,77);
      },mobile?'M1150 435L1820 422V775H1150Z':'M1150 467L1820 421V775H1150Z',6);
      layer((blit,b) => {
        b.translate(1168,mobile?435:463);
        b.transform(1,mobile ? .005 : -.008,0,1,0,0);
        blit(1006,421,197,84,0,-107,636,124);
        blit(1062,491,148,12,0,16,636,41);
      },mobile?'M1150 412L1810 386L1810 406L1150 469Z':'M1150 446L1810 400L1810 429L1150 503Z',13);
      layer((blit,b) => {
        b.translate(1168,horizon);
        b.transform(1,mobile ? .059 : .014,0,1,0,0);
        blit(0,600,535,157,0,-65,638,231);
      },mobile?'M1153 487L1810 474V725H1153Z':'M1153 528L1810 484V725H1153Z',2);
    });
  }

  // A light headwind and a stronger breath of air just after the key.
  // The meadow catches it first, the two ends of the scarf a little later.
  function seaGust(x,t) {
    const u = t-.58*x;
    return .34*Math.sin(4.83*u-4.5*x) + .14*Math.sin(8*u-5*x)
      + .53*pulse(u,dawn+.12,.5) + .92*pulse(u,keystroke-.12,.56)
      - .32*pulse(u,keystroke+.42,.41) + 1.5*draft.bend*pulse(x,draft.x,.36);
  }

  // A pointer crossing the coast is a gust of its own. The grass and the
  // scarf lean after it, swing back past upright and come to rest.
  const draft = {x: .5, bend: 0, speed: 0, seen: 0, at: 0};
  function stir(clientX) {
    const {left, width} = coast.getBoundingClientRect();
    const x = (clientX-left)/width, now = performance.now();
    if (now-draft.seen < 180) draft.speed = Math.max(-8,Math.min(8,draft.speed+36*(x-draft.x)));
    draft.x = x;
    draft.seen = now;
  }
  function calm() {
    const now = performance.now(), dt = Math.min(.07,(now-draft.at)/1000);
    draft.at = now;
    draft.speed -= (46*draft.bend+3.6*draft.speed)*dt;
    draft.bend += draft.speed*dt;
  }

  // Outlines in a 600 x 420 detail of each print. Separate the red
  // fabric from the clouds so neither the cliff nor the sky follows it.
  const folds = [
    ['M98 313C126 278 117 160 221 123C326 79 352 153 439 109C386 178 298 137 261 192C241 223 239 261 208 290L107 339Z',
     'M110 328C232 315 258 215 364 212C418 210 458 233 486 282C375 216 328 333 255 359C211 376 163 368 113 356Z'],
    ['M98 321C134 267 114 154 222 119C322 81 355 164 434 115C384 190 297 132 263 193C246 221 237 264 202 292L105 342Z',
     'M107 336C226 310 269 204 361 201C421 197 466 226 491 282C376 214 322 343 242 360Q190 376 111 358Z'],
    ['M157 294C182 248 174 146 266 124C336 101 350 154 432 121C393 174 316 139 287 191C268 220 265 253 240 271L165 314Z',
     'M162 309C247 293 283 207 358 203C408 199 439 222 461 262C363 206 343 330 259 337Q215 342 164 330Z'],
    ['M146 283C176 234 163 143 253 118C316 96 354 153 413 119C374 175 304 135 277 187C259 215 253 249 219 267L151 304Z',
     'M150 296C241 281 274 202 349 196C409 193 431 223 459 260C355 201 342 315 255 323Q206 328 154 315Z']
  ];
  function cutSilk() {
    const {mobile} = home;
    const {w,h} = scenery;
    const patch = cutRidge(mobile);
    const x = mobile ? 530 : 1430, y = mobile ? 934 : 270;
    const left = mobile ? 228*w/504 : 888*w/1240;
    const top = mobile ? 440*h/756 : 160*h/496;
    const k = mobile ? w/1512 : w/3720;
    const root = mobile ? 172 : 117;
    const patterns = folds[2*mobile+Number(night)].map(d => new Path2D(d));
    const width = Math.round(k*600), height = Math.round(k*420);
    const rootX = root*k;
    const ribbons = patterns.map((shape,j) => {
      const piece = still(width,height,c => {
        c.scale(k,k);
        c.clip(shape);
        c.drawImage(coverArt,-left/k,-top/k,w/k,h/k);
      });
      const length = (mobile ? 174 : 180) + 21*j;
      // Bound the transparent margins by the extrema of the four outlines.
      const start = Math.floor(rootX-8);
      const end = Math.min(Math.ceil(rootX+length+30),Math.ceil(k*(j ? 496 : 444)));
      const stripHeight = Math.ceil((j ? 384 : 348)*k);
      return {piece,start,end,length,h:stripHeight};
    });
    const under = still(width,height,c => {
      c.scale(k,k);
      c.lineWidth = 13;
      c.lineJoin = 'round';
      for(const p of patterns) {
        c.fill(p);
        c.stroke(p);
      }
      c.globalCompositeOperation = 'source-in';
      c.drawImage(patch,(x-left)/k,(y-top)/k,patch.width/k,patch.height/k);
      const wash = c.createLinearGradient(root,0,root+28,0);
      wash.addColorStop(0,'#0000');
      wash.addColorStop(1,'#000');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = wash;
      c.fillRect(0,0,600,420);
    });
    return {left:Math.round(left),top:Math.round(top),rootX,ribbons,under};
  }

  // Lean a picture over the line it stands on.
  function lean(image,x,y,w,h,slope,root) {
    brush.save();
    brush.transform(1,0,-slope,1,slope*root,0);
    brush.drawImage(image,x,y,w,h);
    brush.restore();
  }

  function silk(t,power) {
    const {left,top,rootX,ribbons,under} = scenery.silk ??= cutSilk();
    const y = top-(home.mobile ? 625 : 0);
    brush.drawImage(under,left,top);
    brush.save();
    // Shear a short strip between two samples of the same wave. Neighbouring
    // strips share the exact edge even as the free end changes direction.
    for (const [j,{piece,start,end,length,h}] of ribbons.entries()) {
      let previous = 0;
      for(let i=start; i<end; i+=6) {
        const w = Math.min(6,end-i);
        const u = clamp((i+w-.5-rootX)/length);
        const gust = seaGust(.74+.18*u,t-.09*u-.11*j);
        const lift = power*smooth(.025,.98,u)*((18-3*j)*Math.sin(5.4*t-4.8*u-1.19*j)-21*gust);
        brush.setTransform(1,(lift-previous)/w,0,1,left+i,y+previous);
        brush.drawImage(piece,i,0,w,h,0,0,w,h);
        previous = lift;
      }
    }
    brush.restore();
  }

  // The birds and the boat are printed into the paper. Lift them from
  // small pieces of sky and water before the different depths start to move.
  function cutSky() {
    const mobile = home.mobile;
    const x = mobile ? 278 : 1193, y = mobile ? 625 : 0;
    const w = coverArt.naturalWidth-x, h = 324;
    const gulls = mobile
      ? [[356,834,34,-.31],[440,792,31,-.12],[418,856,20,-.19]]
      : [[1264,146,36,-.31],[1368,94,31,-.12],[1327,167,19,-.19]];
    const sky = still(w,h,c => {
      c.drawImage(coverArt,-x,-y);
      for (const [cx,cy,r] of gulls) {
        const air = sheet(104,56,b => {
          b.drawImage(coverArt,cx-52,cy-71,104,56,0,0,104,56);
          const p = new Path2D();
          p.ellipse(52,25,r+10,15,-.23,0,tau);
          cutout(b,p,3);
        });
        c.drawImage(air,cx-x-52,cy-y-28);
      }
    });
    const mask = sheet(w,h,c => {
      const p = new Path2D(mobile
        ? 'M8 -30H800V327L498 326L175 298H8Z'
        : 'M7 -30H860V301L410 291L179 254L7 251Z');
      c.fillStyle = '#000';
      c.filter = 'blur(10px)';
      c.fill(p);
      c.filter = 'none';
      // The blue fades to paper beside the sun. Ease the cloud drift
      // into that broad wash, well away from the solar disc.
      const haze = c.createLinearGradient(0,0,167,0);
      haze.addColorStop(0,'#0000');
      haze.addColorStop(1,'#000');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = haze;
      c.fillRect(0,0,w,h);
    });
    // Everything the drifting clouds must leave alone, ready to lay over them:
    // the haze beside the sun and the shoreline.
    const rim = still(w,h,c => {
      c.drawImage(sky,0,0);
      c.globalCompositeOperation = 'destination-out';
      c.drawImage(mask,0,0);
    });
    return {x,y,w,h,sky,rim,gulls,shore:mobile ? 258 : 212};
  }

  function skyWind(t,power) {
    const {x,y,w,h,sky,rim,gulls,shore} = scenery.sky;
    const left = 1-smooth(dawn-.45,duration-.12,t);
    const drift = 147*left;
    // Hold the shoreline and sun fixed while the upper edge of the cloud
    // bank travels much faster than the haze at the horizon.
    if (left) {
      const kx = w/(w+drift), ky = h/(h+14*left);
      brush.drawImage(sky,drift*kx,14*left*ky,w*kx,h*ky,x,y,w,h);
      brush.drawImage(rim,0,0,168,h,x,y,168,h);
      brush.drawImage(rim,168,shore,w-168,h-shore,x+168,y+shore,w-168,h-shore);
    } else {
      // Nothing moves but the gulls. Lift them out of the painting.
      brush.drawImage(sky,0,0,226,239,x,y,226,239);
    }
    for (const [i,[gx,gy,r,angle]] of gulls.entries()) {
      const glide = left*(1-.08*i);
      const beat = 8*(t-dawn)+i*2.47;
      const lift = power*(13*Math.sin(beat*.37)+7*Math.cos(beat*.92));
      const rise = home.mobile ? 109 : 131;
      const cx = gx - glide*(home.mobile ? 296 : 385);
      const cy = gy + glide*rise - power*43*Math.sin(3.4*glide)+lift;
      brush.save();
      brush.translate(cx,cy);
      brush.rotate(angle+power*(.14*Math.sin(beat*.36)+.1));
      const k = r*(1+.27*glide+.11*pulse(t,perch+.22+.16*i,.61));
      brush.scale(k,k);
      brush.fillStyle = night ? '#fff1c7' : '#182938';
      const flap = power*(.38*Math.sin(beat)-.12*Math.cos(beat*2));
      for(const side of [-1,1]) {
        brush.save();
        brush.scale(side,1);
        brush.beginPath();
        brush.moveTo(-.08,.06);
        brush.bezierCurveTo(.08,-.22,.55,-.26-flap,.99,-.09-1.28*flap);
        brush.quadraticCurveTo(.48,-.225-1.01*flap,.095,.045);
        brush.quadraticCurveTo(.03,.09,-.08,.06);
        brush.fill();
        brush.restore();
      }
      brush.restore();
    }
  }

  function cutBeam() {
    return still(696,234,c => {
      c.translate(670,117);
      const light = c.createLinearGradient(-657,0,0,0);
      light.addColorStop(0,'#ffe69700');
      light.addColorStop(.65,'#ffde862d');
      light.addColorStop(1,'#ffdf8aba');
      c.fillStyle = light;
      c.filter = 'blur(10px)';
      c.fill(new Path2D('M0 2L-657 93V-91L0 -2Z'));
    });
  }

  // A slow sweep past the headland as the coast comes into view.
  function lantern(t,view) {
    const [lx,ly] = home.mobile ? [923,988] : [1862,350];
    const beam = .79*pulse(t,keystroke+.47,1.05) + .43*pulse(t,signature-.08,.52);
    if (!beam) return;
    ctx.save();
    ctx.translate(view.left+lx*view.unit,view.bottom+(ly-scenery.h)*view.unit);
    ctx.scale(view.unit,view.unit);
    ctx.globalAlpha = beam;
    ctx.rotate(-.025+.18*Math.cos(2.37*(t-dawn)));
    if (night) {
      // Diffuse the edges once in the lamp's own coordinates. Only the
      // rotation and brightness change as the beam sweeps across the sky.
      const cone = scenery.cone ??= cutBeam();
      ctx.drawImage(cone,-670,-117);
    }
    glow(0,0,night?102:46,'#fffedc','#ffe38370');
    star(0,0,night?31:20,'#fffdec');
    ctx.restore();
  }

  function cutSail() {
    const mobile = home.mobile;
    const x = mobile ? 95 : 965, y = mobile ? 1170 : 546;
    const hull = new Path2D(mobile
      ? 'M-34 -8L-27 -9L4 -78L5 -85L8 -85L8 -75L26 -12L35 -12L28 1L-26 3Z'
      : 'M-35 -8L-30 -10L6 -77L7 -86L10 -86L10 -75L28 -10L36 -10L29 1L-29 4Z');
    const sail = still(84,100,c => {
      c.translate(42,90);
      c.clip(hull);
      c.drawImage(coverArt,-x,-y);
    });
    const water = still(118,132,c => {
      c.save();
      c.translate(59,105);
      c.transform(1,mobile ? -.012 : -.058,0,1,0,0);
      c.drawImage(coverArt,mobile?6:1004,y-(mobile?110:115),44,134,-63,-110,126,134);
      c.restore();
      cutout(c,new Path2D('M5 111L53 1L79 1L110 110L93 124H17Z'),4);
    });
    return {x,y,sail,water};
  }

  function sailing(t,power) {
    const {x,y,sail,water} = scenery.boat;
    const glide = 1-smooth(dawn-.46,duration-.14,t);
    const boatX = x+(home.mobile ? 34 : -74)*glide;
    const boatY = y+7*glide+power*(4*Math.sin(6.47*t)+1.8*Math.sin(11*t));
    brush.save();
    brush.drawImage(water,x-59,y-105);
    brush.translate(boatX,boatY);
    brush.save();
    brush.rotate(power*(.12*Math.sin(6.47*t-.75)-.064));
    brush.drawImage(sail,-42,-90);
    brush.restore();
    brush.fillStyle = night ? '#ffe59c' : '#fffeec';
    for(let i=0;i<23;++i) {
      const u = seed(i*.66733 + (t-dawn)*.78);
      const dx = -9-121*u;
      brush.globalAlpha = (1-u)*power;
      brush.beginPath();
      brush.ellipse(dx,(3+seed(i*.34)*19)*u+1,3+15*seed(.51*i),.89,-.082,0,tau);
      brush.fill();
    }
    brush.restore();
  }

  // Straighten one painted breaker into a strip, preserving the paper
  // grain, white lip and transparent blue underside of the original wave.
  function cutBreaker() {
    const ink = still(550,96,c => {
      c.setTransform(1,.106,0,1,0,29-733);
      c.drawImage(panorama,0,0);
      c.resetTransform();
      cutout(c,new Path2D('M-9 21L96 13L184 19L224 11L304 17L556 22V64L238 91L-9 87Z'),4);
      const fade = c.createLinearGradient(0,0,550,0);
      fade.addColorStop(0,'#0000');
      fade.addColorStop(.12,'#000');
      fade.addColorStop(.72,'#000');
      fade.addColorStop(1,'#0000');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = fade;
      c.fillRect(0,0,550,96);
      if (night) {
        // Let the lit face of the wave dissolve into the darker bay
        // before it reaches the grass and the keyboard.
        const depth = c.createLinearGradient(0,34,0,78);
        depth.addColorStop(0,'#000');
        depth.addColorStop(1,'#0000');
        c.fillStyle = depth;
        c.fillRect(0,0,550,96);
      }
    });
    // Each swell samples just one frame. Avoid uploading the entire
    // 3300 × 1600 atlas to draw a single crest.
    const frames = [];
    return i => frames[i] ??= curl(ink,(i+.5)/48);
  }

  // The crest runs along the shore while the face of the wave travels
  // towards the viewer. Spray separates at the steepest part of the curl.
  function breaker(t,power,x,y,w,slope,height) {
    const phase = seed(t*.69);
    const strength = power*smooth(0,.21,phase)*(1-smooth(.68,1,phase));
    if (strength<.005) return;
    const {tile,top} = (scenery.foam ??= cutBreaker())(Math.floor(phase*48));
    brush.save();
    brush.translate(x,y);
    brush.transform(w/550,slope*w/550,0,height,0,0);
    brush.globalAlpha = strength;
    brush.drawImage(tile,224*(phase-.5),72*(phase-.42)+top);
    brush.restore();
  }

  function curl(foam,phase) {
    const rise = Math.sin(Math.PI*phase), stretch = 1+rise*.24;
    const wave = u => (7*Math.sin(u*.024-11*phase)+4*Math.sin(u*.052-17*phase)
      - 29*pulse(u,416*phase+37,121))*rise;
    const crest = Array.from({length:51},(_,i) => wave(i*11));
    // A falling trail of larger drops breaks into small flecks.
    const drops = [];
    for(let i=0;i<95;++i) {
      const u = seed(i*.6211);
      const age = (phase-.72*u)*3.47;
      if (age<=0 || age>=1) continue;
      const x = 428*u+43+63*age;
      const lift = 4*age*(1-age);
      const y = wave(x)-lift*(12+54*seed(i*.382))-4;
      drops.push({x,y,r:lift*(.73+2.19*seed(.677*i)),age});
    }
    // Cut the picture to the paint. Empty rows cost as much as the wave.
    const top = Math.floor(Math.min(...crest.map(y => y-29*stretch),...drops.map(({y,r}) => y-1.7*r)))-1;
    const bottom = Math.ceil(Math.max(...crest)+(night?52:68)*stretch)+1;
    const tile = still(550,bottom-top,c => {
      for (let i=0;i<50;i++) {
        c.setTransform(1,(crest[i+1]-crest[i])/11,0,stretch,i*11,crest[i]-top);
        c.drawImage(foam,i*11,0,11,96,0,-29,11.55,96);
      }
      c.setTransform(1,0,0,1,0,-top);
      c.fillStyle = night ? '#ffefbb' : '#ffffed';
      c.beginPath();
      for (const {x,y,r,age} of drops) {
        c.moveTo(x+r,y);
        c.ellipse(x,y,r*(1.64-age),r*.73,age-.79,0,tau);
      }
      c.fill();
    });
    return {tile,top};
  }

  function surf(t,power) {
    const mobile = home.mobile;
    const y0 = mobile ? 1172 : 553;
    const depth = mobile ? 211 : 240;
    const edge = mobile ? 323 : 1096;
    brush.save();
    const offset = d => power*d*(21*Math.sin(5.25*t-8*d)+6*Math.sin(9.4*t-14*d));
    for(let i=0;i<depth;i+=3) {
      const d = i/depth;
      const dx = power*d*(41*Math.sin(5*t-9*d) + 17*Math.sin(10*t-15*d));
      const a = offset(d), b = offset((i+3)/depth);
      // Reflections move sideways. Stop sampling before the bright rim
      // of the laptop so the water cannot carry a piece of it to the left.
      const sy = y0+i-a;
      const strip = night ? Math.min(edge,mobile
        ? 147+.38*Math.max(0,sy-1190)
        : 1045+.35*(sy-518)) : edge;
      brush.drawImage(coverArt,0,sy,strip,3+a-b,dx,y0+i,strip,3);
    }
    for (let i=1; i<104; ++i) {
      const far = i%4===0;
      const x = far ? (mobile?840:1690)+268*seed(.37*i+.15*t) : edge*seed(i*.615+.093*t);
      const y = far ? (mobile?1131:491)+seed(i*.47)*67
        : y0+(mobile ? 12 : 105-.106*x)+137*seed(i*.417);
      const p = (.5+.5*Math.sin(i*4.1+t*7))**3;
      brush.globalAlpha = p*power;
      brush.fillStyle = night ? '#ffe099' : '#fffef5';
      brush.beginPath();
      brush.ellipse(x,y+offset((y-y0)/depth),3+26*p,.68+1.81*p,-.11,0,tau);
      brush.fill();
    }
    // The water is first on the empty canvas. Mask all strips and glints
    // together so the shoreline only has to be applied once per frame.
    // Rub out what lies outside it: keeping the inside would cost a layer as
    // large as the painting.
    brush.globalAlpha = 1;
    brush.globalCompositeOperation = 'destination-out';
    brush.fillStyle = '#000';
    brush.fill(shape(mobile
      ? 'M-9 1080H420V1420H-9Z M0 1145L136 1146L299 1150V1181L147 1178L189 1280L0 1364Z M740 1080H1033V1260H740Z M843 1126H1024V1158L820 1228Z'
      : 'M-9 470H1200V802H-9Z M0 650L479 612L920 550H1052L1092 605L852 652L491 793H0Z M1600 440H1992V640H1600Z M1750 486H1983L1718 572L1686 519Z'),'evenodd');
    brush.restore();
    sailing(t+dawn,power);
    brush.save();
    // Allow spray to lift above the water, but stop at the laptop.
    brush.clip(shape(mobile
      ? 'M0 1174L144 1173L192 1288L0 1357Z M841 1098L1024 1090V1169L825 1221Z'
      : 'M0 583L1037 504L1088 611L867 648L489 793H0Z M1749 446H1983L1725 576L1701 510Z'));
    if (mobile) {
      breaker(t+.38,power,-71,1252,349,-.105,1.15);
      breaker(t-.21,power,-176,1272,343,-.076,.71);
      breaker(t+.63,power,night?866:777,1153,night?212:274,-.04,.58);
    } else {
      breaker(t+.11,power,435,648,692,-.108,.87);
      breaker(t+.37,power,-97,744,785,-.113,1.37);
      breaker(t-.23,power,36,789,665,-.109,1.14);
      breaker(t+.63,power,night?1782:1634,528,night?307:431,-.061,.69);
    }
    brush.restore();
  }

  // Small overlapping stands rather than one rocking hillside. Each
  // bed pivots at its roots. Its tips pick up the passing breeze first.
  function cutGrass() {
    const beds = home.mobile ? [
      [0,1244,198,292,'M0 1294L162 1259L212 1383L186 1536H0Z'],
      [100,1372,423,164,'M122 1374L365 1417L510 1403L520 1536H108Z'],
      [408,1420,392,116,'M435 1467L645 1422L789 1416V1540H432Z'],
      [644,1300,269,236,'M673 1400L803 1328L887 1309V1536H670Z'],
      [770,1139,254,397,'M783 1288L862 1201L1024 1153V1536H778Z']
    ] : [
      [482,641,420,152,'M511 792L761 678L884 645V795H493Z'],
      [757,590,389,203,'M787 714L978 600L1050 615L1120 761V801H773Z'],
      [874,677,507,116,'M894 723L1083 677L1234 721L1350 710V795H889Z'],
      [1359,658,422,135,'M1376 751L1502 717L1725 663L1755 802H1396Z'],
      [1661,471,322,322,'M1679 614L1756 554L1987 474V801H1661Z']
    ];
    return beds.map(([x,y,w,h,d]) => {
      const layer = still(w,h,c => {
        c.translate(-x,-y);
        c.drawImage(coverArt,0,0);
        cutout(c,new Path2D(d),10);
      });
      return {x,y,w,h,layer};
    });
  }

  // The blades in a clump share a root line. Cache the fine paint and
  // awns at twice the illustration resolution, then flex each clump once.
  function cutTufts() {
    const colors = night
      ? ['#11303a','#0a4e52','#6c8138','#d48f25','#ffe38c']
      : ['#26705f','#70b368','#c5d634','#ffd33b','#fff3a9'];
    // Leave out the empty paper above and beside each clump.
    const crops = [[307,48],[318,148],[326,12],[335,14],[320,36],[336,143],[378,31]];
    return crops.map(([right,top],i) => ({top,tile:still(right,340-top,c => {
      c.setTransform(2,0,0,2,4,329-top);
      for (let j=0;j<14;j++) {
        const k = i*14+j;
        const x = seed(k*.618034)*91;
        const h = 32+seed(k*.4317)*61;
        const lean = h*(.45+.52*seed(.236*k));
        c.fillStyle = colors[(j*3+i)%5];
        c.beginPath();
        c.moveTo(x,0);
        c.quadraticCurveTo(x+lean*.27-6,-h*.65,x+lean,-h);
        c.quadraticCurveTo(x+lean*.31+3,-h*.69,x,0);
        c.fill();
      }
      if(i===1 || i===5) return;
      c.translate(27+seed(.81*i)*52,0);
      c.rotate(.015+.093*Math.cos(i*5));
      c.lineWidth = 1.65;
      c.strokeStyle = colors[0];
      c.stroke(new Path2D('M0 3Q12 -87 95 -138'));
      c.translate(60,-111);
      c.rotate(-.67);
      for(let j=0;j<14;j++) {
        const n = j%2 ? 1 : -1;
        c.save();
        c.translate(j*3.24,0);
        c.rotate((.47-.014*j)*n-.07);
        c.scale(1-.021*j,1-.015*j);
        c.fillStyle = j%2 ? '#d28121' : '#efa619';
        c.fill(new Path2D('M0 0Q5 -5 15 0Q4 5 0 0'));
        c.fillStyle = colors[4];
        c.fill(new Path2D('M0 0Q6 -5 15 0Q8 -2 2 1Z'));
        c.strokeStyle = colors[4];
        c.lineWidth = .73;
        c.stroke(new Path2D('M9 0Q18 0 24 2'));
        c.restore();
      }
    })}));
  }

  function grassWind(t,power,x,y,w,slope,length,count) {
    const tufts = scenery.tufts ??= cutTufts();
    const patches = Math.ceil(count/13);
    brush.globalAlpha = .93*power;
    for(let i=0;i<patches;i++) {
      const bx = x+w*i/patches;
      const by = y+(bx-x)*slope+length*(.19+.27*seed(.431*i));
      const gust = seaGust(bx/scenery.w,t-.084*seed(i*.77));
      const bend = .46*gust+.081*Math.sin(t*11+.36*i);
      const size = length*(.0067+.0025*seed(.911*i)), tall = 1-.37*bend;
      const {tile,top} = tufts[(i+patches)%tufts.length];
      lean(tile,bx-2*size,by+(top/2-164.5)*size*tall,tile.width/2*size,tile.height/2*size*tall,bend/tall,by);
    }
    brush.globalAlpha = 1;
  }

  function meadow(t,power) {
    const beds = scenery.beds ??= cutGrass();
    for(const {x,y,w,h,layer} of beds) {
      const xx = (x+w/2)/scenery.w;
      const wind = seaGust(xx,t-.065)+.29*Math.sin(12*t-15*xx);
      const bend = .193*wind*power, tall = 1-.35*bend;
      lean(layer,x,y+h-h*tall,w,h*tall,bend/tall,y+h);
    }
    if (home.mobile) {
      grassWind(t,power,-50,1421,197,-.50,115,58);
      grassWind(t,power,773,1308,275,-.17,145,78);
      grassWind(t,power,25,1551,957,-.02,95,128);
    } else {
      grassWind(t,power,535,795,523,-.266,99,95);
      grassWind(t,power,1665,646,347,-.33,121,71);
      grassWind(t,power,822,807,1195,-.036,78,147);
    }
  }

  // Sample the unlit fur between the ears. Its flecks and black point
  // differ between the sunny and moonlit paintings.
  function catFur() {
    const [x,y] = home.mobile ? [389,1021] : [1308,356];
    const tile = sheet(64,44,c => c.drawImage(coverArt,-x,-y));
    return ctx.createPattern(tile,'repeat');
  }

  // Keep the eye sockets in the painting. Only the pupil, a pinpoint of
  // reflected light and the lids move. The far eye is foreshortened.
  function readingEyes(t, resting) {
    const look = resting ? resting.look : smooth(dawn-.12,dawn+.48,t) - smooth(perch+.03,perch+.49,t)
      + smooth(keystroke+.08,keystroke+.69,t) - smooth(signature-.62,signature-.22,t);
    const shut = resting ? resting.shut : smooth(perch+.03,perch+.14,t) - smooth(perch+.19,perch+.37,t)
      + smooth(signature-.59,signature-.49,t) - smooth(signature-.44,signature-.27,t);
    if (!look && !shut) return;
    const fur = scenery.fur ??= catFur();
    // The two lighting variants now share the same eye positions and outlines.
    const eyes = home.mobile
      ? [[369,1121,13,25],[428,1103,21,28]]
      : [[1281,451,12,24],[1338,433,20,26]];
    // Match the pixel density of the print, even on a high-DPI display.
    // Keep the blink independent of the slower wave animation.
    const c = scenery.gaze ??= sheet(136,96).getContext('2d');
    const left = eyes[0][0]-40, top = eyes[0][1]-60;
    c.setTransform(1,0,0,1,-left,-top);
    c.clearRect(left,top,c.canvas.width,c.canvas.height);
    const lift = smooth(keystroke+.31,keystroke+1.17,t);
    for (const [x,y,rx,ry] of eyes) {
      const far = rx < 16;
      c.save();
      c.translate(x,y);
      const tilt = far ? -.55 : -.39;
      c.rotate(tilt);
      if (look) {
        c.save();
        c.beginPath();
        c.ellipse(0,0,rx,ry,0,0,tau);
        c.clip();
        c.globalAlpha = smooth(0,.45,look);
        c.fillStyle = wash(-ry,ry*2,night?'#ffdfae':'#ffe9c6','#fff1d6');
        c.fillRect(-rx,-ry,rx*2,ry*2);
        let dx = far ? -.5 : -9.6, dy = ry*.44;
        if (resting) {
          // Resolve the cursor direction in the tilted eye sockets.
          const cos = Math.cos(tilt), sin = Math.sin(tilt);
          dx = mix(dx, (far ? 0 : -2) + (far ? 4.5 : 8)*(cos*resting.x + sin*resting.y), look);
          dy = mix(dy, 2 + 9*(cos*resting.y - sin*resting.x), look);
        } else {
          dx -= look*(far ? 4.2 : 1.75);
          dy -= look*(5+lift*10);
        }
        c.fillStyle = fur;
        c.beginPath();
        c.ellipse(dx,dy,far?7.8:9.8,ry*.57,0,0,tau);
        c.fill();
        c.fillStyle = '#fff6d9';
        c.beginPath();
        c.arc(dx+3,dy-ry*.28,far?1.5:2,0,tau);
        c.fill();
        c.restore();
      }
      if (shut) {
        c.beginPath();
        c.ellipse(0,0,rx+4,ry+4,0,0,tau);
        c.clip();
        c.fillStyle = fur;
        const a = mix(rx+6,rx*.78,shut);
        const crease = ry*.18;
        const corner = (crease+5)*shut;
        c.beginPath();
        c.rect(-30,-40,60,80);
        if (shut<1) {
          c.moveTo(-a,corner);
          for (const side of [-1,1]) {
            const edge = mix(side*(ry+6),crease,shut);
            const x = side*a, y = mix(corner,edge,.56);
            c.bezierCurveTo(x,y,.55*x,edge,0,edge);
            c.bezierCurveTo(-.55*x,edge,-x,y,-x,corner);
          }
        }
        c.fill('evenodd');
        c.translate(0,crease+1);
        c.globalAlpha = smooth(.72,.97,shut);
        c.scale(rx*.89,1);
        c.fillStyle = night?'#ffe7aa':'#ffefca';
        c.fill(new Path2D('M-1 3Q0 -10 1 3Q0 -3 -1 3'));
      }
      c.restore();
    }
    (resting ? brush : ctx).drawImage(c.canvas,left,top);
  }

  // Pivot the near paw at the wrist. The other three feet stay in the
  // original print, including the far paw just behind these toes.
  function typeKey(t) {
    const lift = smooth(keystroke-.54,keystroke-.15,t)-smooth(keystroke-.135,keystroke,t);
    const light = smooth(keystroke-.04,keystroke+.075,t)-smooth(keystroke+.09,keystroke+.51,t);
    if (!lift && !light) return;
    const [x,y] = home.paw;
    ctx.save();
    ctx.translate(x,y);
    if (lift) {
      const paw = new Path2D(home.mobile
        ? 'M2 -9C-8 -32 10 -46 33 -51Q64 -62 84 -121L125 -105Q125 -56 90 -35C64 -24 57 -19 46 -9Q16 5 2 -9Z'
        : 'M3 -11C-6 -29 6 -45 28 -49Q71 -57 85 -121L126 -107Q129 -55 78 -29Q60 -5 44 -2Q15 3 3 -11Z');
      ctx.save();
      ctx.globalAlpha = smooth(0,.18,lift);
      const fur = scenery.fur ??= catFur();
      fill('M-2 -20Q-2 -44 30 -50Q66 -57 88 -112L124 -75Q104 -40 79 -18L56 -4L-2 -6Z',fur);
      // The keyboard recedes under the toes. Continue its near row and
      // soften the contact shadow as the pads separate from the keys.
      const deck = wash(-14,16,night?'#654129':'#34333a',night?'#e7ba70':'#b6b5b4');
      fill('M-5 -10Q20 -16 54 -7L65 -4Q30 5 1 -5Z',deck);
      if (!home.mobile) {
        // Extend the same sunlit keys, one row farther from the viewer.
        ctx.save();
        ctx.clip(shape('M-4 -9Q10 -13 31 -10L51 -5Q23 3 1 -3Z'));
        ctx.drawImage(coverArt,x-41,y-2,44,14,-4,-13,44,14);
        ctx.restore();
      }
      ctx.translate(23,-10);
      ctx.scale(1,.28);
      glow(0,0,48,'#120f14d1','#211b209b');
      ctx.restore();
      ctx.save();
      ctx.translate(91,-107);
      ctx.rotate(.198*lift);
      ctx.translate(-91,107);
      ctx.clip(paw);
      ctx.drawImage(coverArt,-x,-y);
      ctx.restore();
    }
    if (light) {
      ctx.globalAlpha = light;
      glow(2,-5,62,'#fff3c8d9',night?'#ffb73b85':'#ffbe4d4d');
      glow(-71,-69,122,'#ffe39864','#ffca4826');
      star(-6,-3,11*light,'#fff9db',.12);
    }
    ctx.restore();
  }

  function animatePrint(t, resting) {
    const {w,h} = scenery;
    const top = home.mobile ? 625 : 0;
    if (weather.width!==w || weather.height!==h-top) {
      weather.width = w;
      weather.height = h-top;
      brush.setTransform(1,0,0,1,0,-top);
    }
    const power = resting ? .3 : 1-smooth(signature+.12,duration-.025,t);
    if (!weather.isConnected) coast.append(weather);
    weather.style.opacity = resting ? smooth(0,1.5,resting.age) : 1-smooth(duration-.29,duration-.025,t);
    if (!power) return;
    // The breakers have 48 poses per 1.45 s cycle. Reuse the background
    // between samples and leave one frame for the kitten on slower displays.
    const age = breeze-scenery.lastPaint;
    if (!resting && (age<1/31 || (!scenery.reused && age<.055))) {
      scenery.reused = true;
      return;
    }
    scenery.reused = false;
    scenery.lastPaint = breeze;
    calm();
    brush.clearRect(0,top,w,h-top);
    surf(t-dawn,power);
    skyWind(t,power);
    meadow(t,power);
    // Cut the two stationary silhouettes out once, after painting the
    // field. A full-scene clip would apply to every moving wavelet.
    brush.save();
    brush.globalCompositeOperation = 'destination-out';
    brush.fill(scenery.cup,'evenodd');
    brush.fill(scenery.lid);
    brush.restore();
    silk(t,power);
    if (resting) readingEyes(t,resting);
  }

  // Reuse the painted coast at a slower pace, without running the opening
  // camera, cues or full-window canvas. Only visible frames advance this clock.
  let homeVisible = false, homeFrame, idle;
  const blinkDelay = () => 4 + Math.random()*4;
  function pauseHome() {
    cancelAnimationFrame(homeFrame);
    homeFrame = undefined;
    if (idle) {
      idle.last = null;
      idle.target = null;
    }
  }

  function syncHome() {
    if (controls || !ctx || !brush || typeof switchTheme !== 'function') return;
    if (reduced.matches) return releaseCoast();
    const mobile = portraitCoast.matches;
    if (night !== page.hasAttribute('data-night') || home?.mobile !== mobile) releaseCoast();
    if (!homeVisible || document.hidden || document.querySelector('dialog[open]')) return pauseHome();
    const scene = selectCoast();
    home = {mobile};
    if (!scenery) return prepareCoast(scene);
    idle ??= {age: 0, last: null, blink: blinkDelay(), look: 0, x: 0, y: 0};
    homeFrame ??= requestAnimationFrame(animateHome);
  }

  function animateHome(now) {
    if (idle.last === null || now-idle.last >= 1000/15-1) {
      const dt = idle.last === null ? 0 : Math.min(.15, (now-idle.last)/1000);
      idle.last = now;
      idle.age += dt;
      const blink = idle.age-idle.blink;
      idle.shut = smooth(0,.12,blink) - smooth(.19,.37,blink);
      if (blink > .37) idle.blink += blinkDelay();
      const ease = 1-Math.exp(-dt*9);
      idle.look = mix(idle.look, idle.target ? 1 : 0, ease);
      if (idle.target) {
        idle.x = mix(idle.x, idle.target.x, ease);
        idle.y = mix(idle.y, idle.target.y, ease);
      } else if (idle.look < .01) idle.look = 0;
      animatePrint(duration + idle.age*.42, idle);
    }
    homeFrame = requestAnimationFrame(animateHome);
  }

  hero.addEventListener('pointermove', event => {
    if (!homeFrame || event.pointerType !== 'mouse') return;
    stir(event.clientX);
    const bounds = coast.getBoundingClientRect();
    const unit = bounds.width/scenery.w;
    const x = event.clientX - bounds.left - (home.mobile ? 399 : 1310)*unit;
    const y = event.clientY - bounds.bottom + (home.mobile ? 424 : 351)*unit;
    const distance = Math.hypot(x, y, 96*unit);
    idle.target = {x: x/distance, y: y/distance};
  });
  hero.addEventListener('pointerleave', () => { if (idle) idle.target = null; });

  // One uninterrupted move from a two-shot of the kitten and butterfly
  // to the untransformed homepage. Every point on the print travels in a
  // straight line. Neither the wrist nor the wing can kick the camera.
  function coastLens(t) {
    const rest = .18*smooth(blackout-.16,signature-.07,t) + .82*smooth(perch+.53,signature-.07,t);
    const zoom = mix(home.zoom,1,rest);
    const unit = home.px*zoom;
    const left = home.left*(1-rest);
    const bottom = mix(home.base,home.bottom,rest);
    return {zoom,unit,left,bottom,top:bottom-home.artHeight*unit};
  }

  function crossing(t) {
    if (!scenery && coverArt.naturalWidth===(home.mobile?1024:1983) && panorama.naturalWidth) scenery = cutCoast();
    const view = coastLens(t);
    if (view.zoom!==1 || view.bottom!==home.bottom) {
      hero.style.transformOrigin = '0 100%';
      hero.style.transform = 'translate('+view.left+'px,'+(view.bottom-home.bottom)+'px) scale('+view.zoom+')';
    } else {
      hero.style.removeProperty('transform');
    }
    if (!scenery) return;
    animatePrint(t);
    ctx.save();
    ctx.translate(view.left,view.top);
    ctx.scale(view.unit,view.unit);
    readingEyes(t);
    typeKey(t);
    ctx.restore();
    lantern(t,view);
    if (taps.length) ripples(t);
  }

  // A hand or a tap sets a few petals adrift, or sparks at night. They ride
  // off on its push, then the sea breeze takes over and lets them down.
  const petals = [];
  function scatter(x, y, push, count = 1) {
    // In proportion to the kitten: small on the steps, large by the sea.
    const unit = time < dawn ? scale : 2.4 * home.px;
    // A tap opens like a flower. Along a stroke, no two petals rise alike.
    const loose = count > 1 ? 0 : 1;
    for (let i = 0; i < count; i++) {
      if (petals.length > 30) petals.shift();
      const a = count > 1 ? i / count * tau : -Math.PI * (.2 + .6 * Math.random());
      const speed = (70 + (90 + 120 * loose) * Math.random()) * scale;
      petals.push({
        x: x + 34 * loose * unit * (Math.random() - .5), y: y + 34 * loose * unit * (Math.random() - .5),
        vx: speed * Math.cos(a) + push, vy: speed * Math.sin(a) - 50 * scale,
        turn: Math.random() * tau, size: unit * (1.05 + .7 * Math.random()), age: 0,
        color: ['#ffc425', '#ff9a3c', '#fff6d8'][Math.floor(Math.random() * 3)]
      });
    }
  }
  function drift(t) {
    // Nothing floats in front of the paw or in the dark behind it.
    if (t > touch - .05 && t < dawn) petals.length = 0;
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.age += tick / 1.7;
      if (p.age >= 1) {
        petals.splice(i, 1);
        continue;
      }
      p.vx += (30 * scale - p.vx) * 1.9 * tick;
      p.vy += (46 * scale - p.vy) * 1.9 * tick;
      p.x += (p.vx + 26 * scale * Math.sin(p.turn + 8 * p.age)) * tick;
      p.y += p.vy * tick;
      const roll = Math.cos(p.turn + 10 * p.age);
      ctx.save();
      ctx.globalAlpha = smooth(0, .06, p.age) * (1 - smooth(.55, 1, p.age));
      if (night) star(p.x, p.y, p.size * (6 + 2 * roll), '#ffe79a', p.turn);
      else {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.turn + 4 * p.age);
        ctx.scale(p.size * (.3 + .7 * Math.abs(roll)), p.size);
        fill('M0-7Q6-2 1 6Q0 8-1 6Q-6-2 0-7Z', p.color);
      }
      ctx.restore();
    }
  }

  const taps = [];
  function ripples(t) {
    while (taps.length && t-taps[0].at >= .55) taps.shift();
    for (const {x,y,at} of taps) {
      const u = (t-at)/.55;
      ctx.save();
      ctx.translate(x*width,y*height);
      ctx.globalAlpha = 1-u;
      ctx.strokeStyle = night ? '#fff1ad' : '#ffad1c';
      ctx.lineWidth = scale*(3-2*u);
      ctx.beginPath();
      ctx.arc(0,0,scale*(6+46*u*(2-u)),0,tau);
      ctx.stroke();
      star(0,0,scale*12*(1-u),'#ffc121');
      ctx.restore();
    }
  }

  // Face to face, the kitten tips its head to the visitor and reaches for
  // it. Without one it looks straight ahead and meets the glass in the middle.
  function greetVisitor(t, pose, target, bug) {
    if (t < 2.69) return;
    const lean = guest.near * frontal(t) * (1 - smooth(touch - .12, touch + .06, t));
    const nx = Math.tanh((target.x - pose[0]) / 80), ny = Math.tanh((target.y - pose[1]) / 80);
    pose[0] += 5 * lean * nx;
    pose[1] += 4 * lean * ny;
    pose[2] += 7 * lean * nx;
    guest.reach = 0;
    if (t > 3.5) {
      const x = target.x - pose[11], y = target.y - pose[12] + 10, far = Math.hypot(x, y) || 1;
      const aim = guest.near * smooth(3.55, touch - .05, t) * 46 * Math.tanh(far / 46) / far;
      pose[11] += guest.reach = x * aim;
      pose[12] += y * aim;
    }
    // The light behind the paw must not follow a pointer that moves on.
    if (t > touch - .05) return;
    const inside = v => Math.min(.86, Math.max(.14, v));
    contact = {x: mix(.5, inside(bug.x / width), guest.near), y: mix(.5, inside(bug.y / height), guest.near)};
  }

  function ascent(t) {
    const {step, lift, pose} = motion(t);
    const [phone, desktop] = sample([[0,0,0],[.43,0,0],[.60,.03,.01],[.98,.245,.13],[1.12,.317,.21],
      [1.49,.55,.42],[1.68,.6,.463],[1.98,.65,.50],[2.25,.776,.624],[2.66,.94,.803],[3.14,1,1]], t);
    const follow = mix(phone, desktop, wide);
    const start = Math.min(width / 2 + 1.5 * stride * scale, width - 212 * scale);
    const close = closeUp(t);
    const unit = mix(scale, nest.unit, close);
    const stairsX = mix(start - 3 * stride * scale, width * .46, follow);
    const stairsY = height / 2 + scale * (12 - 1.5 * rise + follow * (75 - wide * 30));
    const left = mix(stairsX, nest.x - 3 * stride * nest.unit, close);
    const bottom = mix(stairsY, nest.y - 3 * rise * nest.unit, close);
    const catX = left + (3 - step) * stride * unit;
    const catY = bottom + ((3 - step) * rise - lift) * unit;
    const view = viewAt(t, catX, catY, unit);
    const followWing = t >= 2.64 ? view : null;
    steer(t, chase(t, left, bottom, unit, followWing));
    const bug = insectPosition(t, left, bottom, unit, followWing);
    background(t);
    wind(t);
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.rotate(view.angle);
    ctx.scale(view.r, view.r);
    ctx.save();
    ctx.scale(1 / unit, 1 / unit);
    ctx.translate(-catX, -catY);
    sky(t, catX, catY, unit);
    staircase(t, step, lift, left, bottom, unit);
    if (!followWing) trail(t, left, bottom, unit, bug);
    ctx.restore();
    const dx = bug.x - view.x, dy = bug.y - view.y;
    const target = followWing
      ? {x: (view.c * dx + view.s * dy) / view.r, y: (view.c * dy - view.s * dx) / view.r}
      : {x: (bug.x - catX) / unit, y: (bug.y - catY) / unit};
    if (t>-.35) {
      ctx.save();
      ctx.translate((left - catX)/unit,(bottom - catY)/unit);
      cliffFlowers(t,true);
      ctx.restore();
    }
    greetVisitor(t, pose, target, bug);
    kitten(pose, t, target, lift);
    dreams(t);
    ctx.restore();
    if (t > touch+.06) return;
    if (followWing) trail(t, left, bottom, unit, bug, view);
    ctx.save();
    if (!followWing) {
      ctx.translate(view.x, view.y);
      ctx.rotate(view.angle);
      ctx.scale(view.r / unit, view.r / unit);
      ctx.translate(-catX, -catY);
    } else {
      const zoom = mix(view.r / unit, 1 + .8 * guest.near, smooth(2.66, 3.48, t)) * (1 - smooth(3.82,touch+.06,t));
      ctx.translate(bug.x, bug.y);
      ctx.scale(zoom, zoom);
      ctx.translate(-bug.x, -bug.y);
    }
    if (night) firefly(t, bug);
    else butterfly(t, bug);
    ctx.restore();
    if (taps.length) ripples(t);
  }

  // Keep animated custom properties on the elements that use them. Set any
  // higher, they restyle and repaint the whole coast in every frame.
  let pageOpacity;
  function revealPage(opacity) {
    if (opacity === pageOpacity) return;
    pageOpacity = opacity;
    for (const part of fades) part.style.setProperty('--page-in', opacity);
    for (const section of pageSections) section.style.opacity = opacity;
  }

  function draw(t) {
    ink = pigment(false, t >= blackout);
    // Let the page through a moment early, while the paw still hides it.
    stage.classList.toggle('clear', t >= touch);
    ctx.clearRect(0, 0, width, height);
    if (t < blackout) {
      ascent(t);
      ctx.save();
      ctx.globalAlpha = 1 - smooth(touch, blackout, t);
      ctx.drawImage(grain, 0, 0, width, height);
      ctx.restore();
    } else {
      crossing(t);
    }
    if (t > touch+.11 && t < blackout+.88) pawWindow(t);
    if (petals.length) drift(t);
    if (!wakeButton.hidden) return;
    const lineIn = t>dawn-.07 ? leaveCoast(t) : 0;
    revealPage(smooth(signature-.51,duration-.09,t));
    if (t > signature-.59) {
      title.style.setProperty('--title-in', smooth(signature-.59,signature-.05,t));
      inkline.style.setProperty('--line-in', lineIn);
      const raysIn = smooth(signature+.40,duration,t);
      for (const ray of rays) ray.style.setProperty('--rays-in', raysIn);
    }
    // Full just before Skip leaves, with the homepage already on its way.
    progress.value = clamp((t - sleeping) / (keystroke + .3 - sleeping));
    played.style.setProperty('--played', progress.value);
    stage.style.setProperty('--control-opacity', 1 - smooth(3.88,4.17,t)
      + smooth(dawn+.44,dawn+.75,t) - smooth(keystroke+.22,keystroke+.65,t));
    if (t > signature-.16 && page.dataset.opening !== 'exiting') page.dataset.opening = 'exiting';
  }

  // Live fallback for browsers that cannot play the recording.
  const beats = [
    [-2.19, [69]], [-1.83, [74]], [-1.63, [76]], [-1.19, [62,69], .47], [-.55, [74]], [-.23, [81]],
    [0, [50, 57, 66]], [.54, [69]], [.98, [54, 74], .16], [1.14, [76]],
    [1.49, [55, 79], .18], [1.80, [76]], [2.06, [69, 74, 76], .58],
    [2.64, [50, 57, 66], .22], [2.86, [], .78], [3.22, [74]], [3.51, [81]],
    [touch, [69], .22], [dawn+.045, [86], .50], [dawn+.24, [81, 88]],
    [perch, [57, 69, 76], .57], [perch+.40, [81]], [keystroke, [50, 57, 66, 74], .17],
    [keystroke+.49, [69, 81], .86], [keystroke+.735, [76, 86, 88]],
    [signature-.38, [55, 62, 71, 79]],
    [signature, [62, 69, 74], .44], [signature+.46, [81, 86]]
  ];
  // Across the Floating Steps (ms) -> drawing time. The woodwind run
  // leads into the star. From dawn on, a second of drawing is one of music.
  const timing = [
    [0,sleeping], [114,-2.26], [380,-2.07], [690,-1.82], [1830,-.78],
    [2140,-.57], [2510,-.35], [2910,-.10], [3130,.10], [3360,.305],
    [3650,.56], [4080,.98], [4590,1.49], [5330,2.05], [6070,2.64],
    [6190,2.76], [6750,3.32], [6970,3.51], [7260,3.82], [7425,touch],
    [7730,blackout], [7920,dawn], [9090,perch], [10090,keystroke], [11820,signature],
    [12420,duration], [12520,duration+.10]
  ];
  let frame, started, nap, lastFrame, controls, resized, time;
  function cue(t) {
    if (music?.hasIntro) {
      time = t;
      return;
    }
    const beat = beats.findLast(([at]) => at <= t);
    if (beat && time < beat[0]) {
      music?.play(beat[1], .072, beat[2]);
    }
    if (time < blackout && t >= blackout) music?.gust();
    time = t;
  }

  function clearWake() {
    clearTimeout(nap?.timer);
    nap = null;
  }

  // Preserve the unspent part of the six visible seconds in a background tab.
  function scheduleWake(reset = false) {
    if (!nap) return;
    clearTimeout(nap.timer);
    const now = performance.now();
    if (reset) nap.remaining = napDuration;
    else if (nap.timer) nap.remaining = Math.max(0, nap.until - now);
    nap.timer = null;
    if (!nap.ready || document.hidden) return;
    nap.until = now + nap.remaining;
    nap.timer = setTimeout(wake, nap.remaining);
  }

  async function waitForCover(images) {
    clearWake();
    const current = nap = {remaining: napDuration};
    // Failed artwork must not strand the visitor on the opening screen.
    await Promise.allSettled([images, document.fonts.ready]);
    requestAnimationFrame(() => {
      if (nap !== current) return;
      nap.ready = true;
      scheduleWake();
    });
  }

  function finish(cause) {
    clearWake();
    music?.stopIntro(cause);
    controls?.abort();
    cancelAnimationFrame(frame);
    delete page.dataset.opening;
    stage.classList.remove('clear');
    releaseCoast(true);
    skyButton.hidden = wakeButton.hidden = true;
    taps.length = petals.length = 0;
    stage.style.removeProperty('--control-opacity');
    pageOpacity = undefined;
    for (const section of pageSections) section.style.removeProperty('opacity');
    title.style.removeProperty('--title-in');
    inkline.style.removeProperty('--line-in');
    for (const part of fades) part.style.removeProperty('--page-in');
    for (const ray of rays) ray.style.removeProperty('--rays-in');
    canvas.width = canvas.height = backdrop.width = backdrop.height = 0;
    grain = hung = null;
    controls = started = lastFrame = undefined;
    syncHome();
  }

  function animate(now) {
    try {
      const waiting = !wakeButton.hidden;
      if (resized || night !== page.hasAttribute('data-night')) {
        measure();
        layGrain();
        resized = false;
      } else if (waiting && guest.near < .01 && now - lastFrame < 1000 / 32) {
        // The sleeping kitten needs few frames until a visitor comes near.
        frame = requestAnimationFrame(animate);
        return;
      }
      tick = Math.min(.05, now / 1000 - (breeze || now / 1000));
      breeze = now / 1000;
      if (waiting) {
        lastFrame = now;
        pet = mix(pet, now - petAt < 740 ? 1 : 0, 1 - Math.exp(-7 * tick));
        draw(sleeping);
        frame = requestAnimationFrame(animate);
        return;
      }
      const elapsed = Math.max(0, now - started);
      let t = sample(timing, elapsed)[0];
      // Smooth a cold first paint or a late frame without allowing
      // unbounded drift between the music and the chase on slow devices.
      if (lastFrame !== undefined) {
        const advance = (now - lastFrame) / 1000;
        const paced = time + Math.min(advance * 1.12, .05);
        t = Math.max(t - .10, Math.min(t, paced));
      }
      lastFrame = now;
      if (t >= duration) return finish('complete');
      cue(t);
      draw(t);
      frame = requestAnimationFrame(animate);
    } catch (error) {
      finish();
      throw error;
    }
  }

  function wake() {
    if (wakeButton.hidden) return;
    clearWake();
    skyButton.hidden = wakeButton.hidden = true;
    page.dataset.opening = 'playing';
    lastFrame = undefined;
    started = performance.now();
    music?.startIntro(started);
    if (!music?.hasIntro) music?.play([62, 66], .085, .16);
  }

  function play(event) {
    if (controls) return;
    music?.prepareIntro();
    // Some reloads restore the old scroll offset after the first paint,
    // even with manual restoration. A visitor's own scroll still skips.
    let restoring = !event && navigationType === 'reload';
    if (scrollY > 1) window.scrollTo({ top: 0, behavior: 'instant' });
    page.dataset.opening = 'sleeping';
    // Nothing on the page needs drawing until the kitten has signed it.
    revealPage(0);
    releaseCoast();
    skyButton.hidden = wakeButton.hidden = false;
    if (event?.detail === 0) wakeButton.focus({preventScroll: true});
    time = sleeping;
    petAt = -Infinity;
    pet = skyHover = 0;
    greet();
    controls = new AbortController();
    const options = { signal: controls.signal };
    const requestMeasure = () => { resized = true; };
    window.addEventListener('resize', requestMeasure, options);
    document.addEventListener('visibilitychange', () => scheduleWake(), options);
    stage.querySelector('.audio').addEventListener('click', () => scheduleWake(true), options);
    window.addEventListener('pagehide', finish, options);
    window.addEventListener('hashchange', finish, options);
    window.addEventListener('wheel', () => { restoring = false; }, {...options, passive: true});
    window.addEventListener('pointerdown', () => {
      restoring = false;
      if (page.dataset.opening === 'exiting') finish();
    }, options);
    window.addEventListener('scroll', () => {
      if (scrollY <= 1) return;
      if (!restoring) return finish();
      window.scrollTo({top: 0, behavior: 'instant'});
      requestMeasure();
    }, options);
    window.addEventListener('keydown', event => {
      restoring = false;
      if (event.key === 'Escape' || (!stage.contains(event.target) && ['Enter', ' '].includes(event.key))) {
        event.preventDefault();
        if (event.key === 'Escape') finish();
        else if (!event.repeat && !wakeButton.hidden) wake();
        else if (!event.repeat) finish();
      }
    }, options);
    document.addEventListener('focusin', event => {
      if (!stage.contains(event.target)) finish();
    }, options);
    reduced.addEventListener('change', finish, options);
    skip.addEventListener('click', finish, options);
    wakeButton.addEventListener('click', wake, options);
    function stroke(event) {
      scheduleWake(true);
      if (nest && event.clientY < nest.y && Math.abs(event.clientX - nest.x) < 104 * nest.unit) {
        petAt = performance.now();
        if (event.type === 'pointerdown') pet = 1;
      }
    }
    wakeButton.addEventListener('pointermove', stroke, options);
    wakeButton.addEventListener('pointerdown', stroke, options);
    // A finger leaves the glass at once. Let the butterfly stay with it a moment.
    function lead(event) {
      const {clientX: x, clientY: y} = event;
      const swept = guest.until > performance.now() ? x - guest.x : 0;
      if (time >= dawn && time < signature - .3) {
        stir(x);
        // One petal for every stretch of meadow the hand has crossed.
        guest.swept += Math.abs(swept);
        if (guest.swept > 84 * scale) {
          guest.swept = 0;
          scatter(x, y, Math.max(-320, Math.min(320, swept * 9)) * scale);
        }
      }
      guest.x = x;
      guest.y = y;
      guest.until = event.pointerType === 'mouse' ? Infinity : performance.now() + 1500;
    }
    stage.addEventListener('pointermove', lead, options);
    stage.addEventListener('pointerdown', lead, options);
    stage.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') guest.until = 0;
    }, options);
    skyButton.addEventListener('click', event => {
      scheduleWake(true);
      switchTheme(event);
    }, options);
    canvas.addEventListener('click', event => {
      if (!wakeButton.hidden) return wake();
      if (taps.length >= 6) taps.shift();
      taps.push({x:event.clientX/width,y:event.clientY/height,at:time});
      scatter(event.clientX, event.clientY, 0, 6);
      // A tap as the kitten holds up its paw is a high five.
      if (time > 3 && time < touch + .05) {
        guest.met = true;
        return music?.play([76, 81, 85], .05);
      }
      // Each scene answers a note higher, in the key of the recording.
      const scene = [...jumps.map(jump => jump.end), 3, dawn].filter(start => time >= start).length;
      music?.play([[76, 78, 80, 83, 85, 88][scene]]);
    }, options);
    document.fonts.ready.then(requestMeasure);
    requestMeasure();
    frame = requestAnimationFrame(animate);
  }

  if (!ctx || typeof switchTheme !== 'function') return finish();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      homeVisible = entry.isIntersecting;
      syncHome();
    }).observe(hero);
  } else {
    const checkView = () => {
      homeVisible = hero.getBoundingClientRect().bottom > 0;
      syncHome();
    };
    window.addEventListener('scroll', checkView, {passive: true});
    homeVisible = hero.getBoundingClientRect().bottom > 0;
  }
  new MutationObserver(syncHome).observe(page, {
    subtree: true, attributes: true, attributeFilter: ['open', 'data-night']
  });
  portraitCoast.addEventListener('change', syncHome);
  reduced.addEventListener('change', syncHome);
  document.addEventListener('visibilitychange', syncHome);
  window.addEventListener('pageshow', syncHome);
  replay.hidden = false;
  replay.addEventListener('click', play);
  if (page.dataset.opening === 'pending') {
    if (reduced.matches || (location.hash && location.hash !== '#home')) finish();
    else play();
  } else syncHome();
})();
