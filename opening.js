// A little flipbook for the coast. All poses, camera motion and ink share one clock.
(() => {
  'use strict';
  const page = document.documentElement;
  const stage = document.querySelector('.opening');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const skip = stage.querySelector('.skip-intro');
  const wakeButton = stage.querySelector('.wake-kitten');
  const skyButton = stage.querySelector('.dream-sky');
  const music = typeof score === 'undefined' ? null : score;
  const progress = stage.querySelector('.intro-progress');
  const replay = document.querySelector('.replay');
  const coast = document.querySelector('.coast');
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
  let nest, breeze, pet, petAt, skyHover;
  // All three inks come through together as the steps give way to the shore.
  let press, plateKey;

  function fill(d, color) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  }
  function line(d, color, size) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.stroke(new Path2D(d));
  }
  function oval(x, y, rx, ry, color, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // A fixed tile keeps the paper still while the ink moves over it.
  function paperGrain() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 192;
    const brush = tile.getContext('2d');
    const flecks = brush.createImageData(tile.width, tile.height);
    for (let i = 0; i < flecks.data.length; i += 4) {
      const light = Math.random() > .6;
      flecks.data.fill(light ? 255 : 24, i, i + 3);
      flecks.data[i + 3] = Math.random() ** 3 * (light ? 17 : 9);
    }
    brush.putImageData(flecks, 0, 0);
    return ctx.createPattern(tile, 'repeat');
  }

  // Keep the flecks in the black ink attached to the drawing, like the
  // grain in the printed kitten. Both palettes use the same registration.
  const coats = [];
  function pigment(scarlet = false) {
    const key = Number(night) + 2 * Number(scarlet);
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
      const dust = (random() - .61) * 21 + 140 * random() ** 28;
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

  // A pointed brush follows the tangent of a cubic. Cluster short dry
  // hairs near changes in curvature, with a few gaps in the rim light.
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
      const l = 3.8 + n*.48, w = (.62 + ((5*i)%7)*.23) * side;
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
    [-.46,  -43, -99,-12,  -18,-54, 35,-39,   -76, -4,  64, -7,  -31,-12,  14,  0,   12],
    [-.36,  -31,-117,-24,  -12,-67, 34,-34,   -48,-18,  41,  0,  -15,  0,  17, -3,   18],
    [-.26,  -29,-110,-26,  -13,-61, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,   18],
    [-.16,  -26,-109,-18,  -14,-60, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,   10],
    [-.07,  -29,-101, -8,  -18,-53, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,    5],
    [0,     -29,-102,-10,  -18,-54, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,    1],
    [.09,   -29,-102,-10,  -18,-54, 34,-33,   -40,  0,  39,  0,  -15,  0,  14,  0,    3],
    [.17,   -42,-115, 13,  -24,-62, 34,-33,   -43, -4,  39,  0,  -15,  0,  14,  0,   -7],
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
    [1.99,  -62, -61,  9,  -38,-25, 19,-32,   -41,  0,  33,  0,  -59,  0,   6,  0,  -10],
    // One last reach. The other forepaw stays folded until the miss.
    [2.05,  -75,-108, 26,  -45,-72, 13,-43,   -76,-32,  33,  0,  -52,-14,  10, -6,    4],
    [2.13,  -78,-124, 21,  -53,-86, 24,-43,  -106,-44,  78, 15,  -55,-28,  48,  8,   14],
    [2.225, -76,-115, 10,  -52,-69, 42,-49,  -121,-48, 105,  0,  -71,-23,  73, 10,    3],
    [2.305, -73,-115,  7,  -54,-61, 45,-57,  -131,-69,  97, -5,  -69, -6,  58,  2,   -4],
    [2.355, -73,-113,  9,  -51,-60, 45,-63,  -124,-62,  74, -7,  -78, -8,  32,-13,  -11],
    [2.43,  -67, -94,  1,  -39,-52, 37,-78,  -101,-21,  42, -9,  -79,-25,   9,-19,  -19],
    [2.53,  -63, -80,-14,  -31,-47, 25,-85,   -86,  9,  22,-26,  -49, -4,   1,-29,  -35],
    [2.64,  -54, -76,-11,  -24,-46, 34,-72,   -69,  0,  33,-23,  -32,-11,  13,-33,  -32],
    [2.682, -63, -59, -5,  -38,-29, 32,-57,   -69,  0,  39,-11,  -34,  0,  13,-20,  -28],
    [2.732, -68, -51,  0,  -43,-21, 19,-33,   -69,  0,  36,  0,  -34,  0,  10, -6,  -18],
    [2.80,  -67, -55,  1,  -43,-23, 22,-30,   -69,  0,  36,  0,  -34,  0,   9,  0,   -4],
    [2.86,  -65, -62,  6,  -42,-26, 24,-30,   -69,  0,  36,  0,  -34,  0,   9,  0,   -6],
    // Set both paws on the keyboard, then tilt the head toward the shore.
    [2.975, -45,-108, 19,  -23,-59, 33,-36,   -69,  0,  36,  0,  -34,  0,   9,  0,    7],
    [3.07,  -24,-125,-11,   -9,-74, 44,-32,   -51,-10,  36,  0,  -34,  0,   9,  0,   -8],
    [3.19,  -24,-124,-11,   -9,-74, 44,-32,   -50,  0,  36,  0,  -34,  0,   9,  0,  -10],
    [3.275, -30,-117,  2,   -7,-74, 48,-32,   -50,  0,  36,  0,  -52,-19,  10,  0,  -14],
    [3.38,  -28,-135,-17,   -6,-91, 53,-33,   -45,-22,  40,  0,  -69,-11,  16,  0,  -22],
    [3.485, -20,-133,-32,   -6,-94, 55,-32,   -39, -6,  47, -1,  -66,-18,  40, -2,  -24],
    [3.55,  -22,-137,-29,   -5,-95, 55,-32,   -39, -9,  52, -2,  -66, -9,  62, -4,  -22],
    [3.62,  -22,-136,-28,   -5,-95, 55,-32,   -39, -1,  52, -2,  -66, -7,  62, -4,  -21]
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
    [2.12,   9,-13,-65, -96, -49], [2.24, 18, 14,-20, -62, -63],
    [2.355, -8, 12, 20,  -3, -42], [2.48,-29,-14, 18,  32,  -3],
    [2.64, -46,-58,-33,  10,  26], [2.76,-22,-75,-93, -64, -11],
    [2.89,  10,-23,-69,-116,-161], [3.04,  6,-16,-67,-113,-177],
    [3.18,   1,-31,-75,-100,-102], [3.29, -7,-41,-76, -82, -25],
    [3.48, -14,-61,-87, -74, -42], [3.62,-17,-63,-92, -73, -25],
    [3.86, -17,-63,-92, -73, -20], [4.14,-17,-63,-92, -73, -21]
  ];
  function tail(x, y, t, sit, curled) {
    const angles = sample(swishes, t);
    const rest = 1 - smooth(sleeping, -2, t);
    angles[4] += rest * (4 * Math.sin(2.6 * breeze - .8) + 19 * pet);
    const folded = 1 - smooth(-1.45, -.84, t);
    let px = x + 19 + 5 * sit - 15 * folded, py = y - 8 + 34 * sit - 8 * folded;
    const hook = smooth(-1.09,-.96,t) - smooth(-.73,-.54,t);
    // On a narrow sill the root pivots in before the tip sweeps past it.
    px -= 10*hook + (portraitCoast.matches ? 11*pulse(t,-1.11,.14) : 0);
    py -= 11*hook;
    let path = `M${px} ${py}`, contour = path;
    const segment = 30 + 2*folded + 1.4*hook + (portraitCoast.matches ? .2 : 1.5)*sit - 5.2*pulse(t,-1.155,.155);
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
    const color = far ? (night ? '#141f39' : '#302c2c') : ink;
    const up = Math.max(air, smooth(0, 19, -py)) * (1 - sit);
    const dx = px - x, dy = py - 10 - y;
    const fold = 1 - smooth(24, 86, Math.hypot(dx, dy));
    const reach = rear ? 0 : smooth(42, 82, -dx) * up;
    const scoop = reach * smooth(27, 70, -py);
    // Knees point forward, elbows back. Draw the hock separately from the
    // toes so the leg can fold without shortening the sole against the stone.
    const wrist = rear ? bow : close;
    const kx = mix(x + dx*.43 + (rear ? -23 : 17) * fold, x + (rear ? -12 : 7), wrist);
    const ky = mix(y + dy*.48 + (rear ? -6 : 4) * fold + (39 - 13*air) * scoop, y + (rear ? 32 : 12), wrist);
    const wx = mix(px + (rear ? 17 * fold : 5 + 8 * reach), px + (rear ? 12 : 16), wrist);
    const wy = mix(py - 15 - (rear ? 9 * fold : 1) + 10 * reach + (22 - 7 * air) * scoop, py - (rear ? 22 : 11), wrist);
    const ax = x + (rear ? 9*bow : 0);
    const ay = y + (rear ? -6*bow : close * (16 - 7*bow));
    const legPath = `M${ax} ${ay} Q${kx} ${ky} ${(kx + wx) / 2} ${(ky + wy) / 2}
      Q${wx} ${wy} ${px} ${py - 10}`;
    const angle = mix(up * (rear ? .52*smooth(10,53,dx) : mix(-.86,.08,reach) + (.81-.34*air)*scoop), 0, close);
    const radius = 13 - 2 * up + close * (1 + 2*up);
    if (night) {
      if (far || rear || !close) line(legPath, '#99cbed', 23 + 3*bow*rear);
      oval(px, py - 10, radius + 1.4, 11.4, '#99cbed', angle);
    }
    line(legPath, color, 20 + 3 * bow * rear);
    if (rear) {
      line(`M${x} ${y} Q${(x + kx) / 2} ${(y + ky) / 2}
        ${(x + 2 * kx + wx) / 4} ${(y + 2 * ky + wy) / 4}`, color, 28);
    }
    ctx.save();
    ctx.translate(px, py - 10);
    ctx.rotate(angle);
    oval(0, 0, radius, 10, color);
    if (close && (!far || rear)) {
      ctx.save();
      ctx.globalAlpha *= close;
      line('M-7 8Q-11 4 -7 0M0 10Q-3 4 0 1', '#ffe5ba', .75);
      ctx.restore();
    }
    if (!far && !rear && !close) {
      // Two tiny arcs only show when the toes fan out to catch the insect.
      if (scoop > 0) {
        ctx.globalAlpha *= scoop;
        oval(-6, -5, 6, 6, color);
        oval(-8, 2, 6, 6, color);
        line('M-13 0 q2 -2 5 -1 M-11 5 q2 -2 4 -1', '#ffe7c8', 1.35);
      } else if (sit > 0) {
        line('M-7 8 q-2 -5 4 -8', `rgba(255,246,224,${sit * .75})`, 1);
      }
    }
    ctx.restore();
  }

  // Tuck the hind leg into the flank, then straighten it under the high
  // arch of the back. The pale cuts follow the knee, never the camera.
  function body(sx, sy, hx, hy, sit, settle, t) {
    const tucked = 1 - smooth(-1.44, -1.04, t);
    const bow = smooth(-1.44, -1.04, t) - smooth(-.7, -.35, t);
    const a = {x: sx+13, y: sy-37-13*tucked+10*bow};
    const b = {x: sx+48, y: sy-38-24*tucked-42*bow};
    const c = {x: hx+33+14*tucked-4*bow, y: hy-54-14*tucked-11*bow};
    const d = {x: hx+37+19*tucked-7*bow, y: hy-4+10*tucked+18*bow};
    const back = `M${sx-27} ${sy} Q${sx-18} ${sy-45} ${a.x} ${a.y}
      C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}
      Q${hx + 40 + 14*tucked - 19*bow} ${hy + 32 + 6*tucked + 6*bow} ${hx + 5-15*bow} ${hy + 32 + 4*tucked + 4*bow}`;
    const cx = sx - 12 - 18*tucked, cy = sy + 17 + sit * 49 + 32*tucked + 17*bow;
    const lx = mix(hx + 5-15*bow, hx - 9, settle), ly = mix(hy + 32 + 4*tucked + 4*bow, hy + 18, settle);
    const c1x = mix(lx + (cx - lx) * 2 / 3 + 17*bow, sx + 25, settle), c1y = mix(ly + (cy - ly) * 2 / 3+21*bow, sy + 75, settle);
    const c2x = mix(sx - 27 + (cx - sx + 27) * 2 / 3, sx - 40, settle), c2y = mix(sy + (cy - sy) * 2 / 3+6*bow, sy + 105, settle);
    fill(back + `L${lx} ${ly} C${c1x} ${c1y} ${c2x} ${c2y} ${sx - 27} ${sy}Z`, ink);
    if (night) line(back, '#a9def3', 1.5);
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
    // The ends lag the knot by different amounts.
    const then = sample(drawings, t - .075);
    const before = sample(drawings, t - .145);
    const ripple = mix((Math.sin(t * 12 - .7) * .36 + (then[1] - y + 34) / 76) * (1 - sit), .25 * Math.sin(3 * breeze), folded);
    const tip = mix((Math.sin(t * 12 - 2.2) * .52 + (before[1] - y + 34) / 100) * (1 - sit), .35 * Math.sin(3 * breeze - 1), folded);
    const f = folded;
    const long = mix(110,109,sit) - 31*f;
    const red = pigment(true);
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
    [-.29,-42,-69, 41,-64], [-.18,-43,-69, 33,-72],
    [-.10,-41,-67, 41,-59],
    [0,    -42,-61, 35,-66], [.075,-55,-49, 35,-66], [.15,-41,-72, 42,-60],
    [.22,  -43,-65, 52,-49], [.29, -43,-65, 35,-66], [.39,-43,-66, 40,-62],
    [.49,  -52,-49, 54,-47], [.62, -29,-58, 54,-43], [.76,-28,-59, 54,-42],
    [.92,  -40,-66, 39,-61], [1.05,-53,-50, 56,-46], [1.13,-32,-67, 44,-58],
    [1.27, -35,-62, 47,-54], [1.45,-41,-68, 38,-64], [1.56,-53,-49, 53,-48],
    [1.66, -39,-71, 34,-69], [1.72,-41,-66, 46,-56], [1.79,-44,-64, 38,-64],
    [1.87, -49,-57, 47,-57], [1.97,-49,-57, 49,-55], [2.12,-26,-57, 55,-42],
    [2.29, -33,-62, 51,-50], [2.40,-40,-67, 35,-65], [2.58,-38,-63, 43,-58],
    [2.73, -56,-45, 56,-44], [2.82,-54,-48, 45,-57], [2.91,-40,-71, 37,-67],
    [3.02, -44,-65, 36,-64], [3.09,-43,-66, 54,-48], [3.19,-43,-66, 41,-63],
    [3.30, -46,-57, 48,-54], [3.42,-41,-67, 35,-64]
  ];

  function blink(t, shut, open, release) {
    return smooth(shut - .037, shut, t) - smooth(open, open + release, t);
  }

  function face(x, y, tilt, wind, t, sit, target) {
    const doze = 1 - smooth(-2.22, -1.85, t);
    const close = 1 - smooth(-.54, 0, t);
    const yawn = smooth(-1.33, -1.06, t) - smooth(-.90, -.71, t);
    const stretch = smooth(-1.43, -1.08, t) - smooth(-.79, -.5, t);
    const rubbing = smooth(-2.08,-1.87,t) - smooth(-1.54,-1.32,t);
    const glance = smooth(2.945, 3.035, t) - smooth(3.215, 3.315, t);
    const turn = smooth(.08, .17, t) - .39 * pulse(t, 1.275, .155) - glance + 1.16 * stretch + .23 * close;
    const bounce = .68 * pulse(t, 1.048, .076) + .85 * pulse(t, 1.56, .089) + pulse(t, 2.736, .117);
    const rush = pulse(t, .69, .18) + pulse(t, 1.21, .14) + pulse(t, 2.18, .23);
    const stalk = smooth(1.74, 1.83, t) - smooth(1.99, 2.07, t);
    const r = tilt * rad;
    const sx = mix(1, .96, sit) + .088 * bounce - .032 * rush + .025 * close - .18*stretch;
    const sy = 1 - .135 * bounce + .032 * rush - .18 * stretch;
    const cream = night ? '#ffefc3' : '#ffedce';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.scale(sx, sy);
    let [lx, ly, rx, ry] = sample(ears, t);
    if (doze) {
      const twitch = doze * (pulse(breeze % 4.7, 3.5, .16) + pet * .7);
      lx -= 6 * twitch;
      ly += 11 * twitch;
      rx += 7 * doze * pulse(breeze % 4.7, 3.77, .13);
      ry -= 8 * doze * pet;
    }
    // The crown is a continuous curve under both ears. Sink each ear into
    // the cheek so its base stays round even at the extremes of a flick.
    const w = 1 - close;
    const ex = mix(lx, -51, sit), ey = mix(ly, -69, sit);
    const fx = mix(rx + 3 * stretch, 20, sit), fy = mix(ry - 9*stretch, -77, sit);
    const rim = night ? '#bddff7' : '#ffe7be';
    const left = -48 - 6*w;
    const right = 44 + 10*w;
    const crown = -40 - 5*w;
    const cheek = 39 + w;
    const a = left + 3, b = -21 + w * 7;
    const c = -11 + 25*w - 10*sit, d = right - 8;
    const outer = `M${a + 16*stretch} -5 C${ex - 6 - 9*stretch} ${ey + 25} ${ex - 7} ${ey + 2 - 12*stretch} ${ex} ${ey - 12*stretch}
      C${ex + 6} ${ey - 2 - 12*stretch} ${b+5+20*stretch} ${-37-9*stretch} ${b+12+21*stretch} -28 L-21 -5Z`;
    const inner = `M${c-4+6*stretch} -24 C${c-1+11*stretch} ${-44+7*stretch} ${fx-7} ${fy-1} ${fx} ${fy}
      C${fx+8} ${fy} ${d+2+8*stretch} -32 ${d+4+4*stretch} -13 L7 -10Z`;
    const outline = `M${left} 1 C${left+.8} -21 -29 ${crown} -4 ${crown}
      C22 ${crown} ${right-2} -24 ${right} -2 C${right+3} 24 24 ${cheek} -4 ${cheek}
      C-30 ${cheek} ${left-2} 21 ${left} 1Z`;
    const knot = 42 + 2*close + 6*rubbing + 6*stretch - sit;
    const knotY = 37 - 23*close - 26*doze + rubbing - 22*stretch + 2*sit;
    const band = `M${-19+28*close} ${29-15*close}
      C${-5+33*close} ${47-21*close} 31 ${43+1*close} ${right-4} 22
      Q${right+4} 7 ${knot} ${knotY}`;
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
    // Open the lower jaw about the hinge, preserving a dark chin around
    // the tongue. The muzzle and the two white teeth stay with the skull.
    if (stretch) {
      ctx.save();
      ctx.translate(-28,14);
      ctx.scale(stretch,stretch);
      fill('M-18 -16 Q-19 -9 -18 -2 C-16 5 -10 10 -7 18 Q-3 25 13 25 Q43 24 41 -13Z', ink);
      hairs([-8,16, -7,23, 3,25, 16,25], 5, ink,-.65);
      fill('M-11 12C-8 25 4 25 18 24Q-12 33 -11 12',ink);
      line('M-6 22Q4 28 14 26M12 26L20 27',rim,.72);
      ctx.restore();
    }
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
    const watch = smooth(.033, .095, t) - smooth(2.94, 3.015, t)
      + .69 * pulse(t, -.55, .26) + .40 * pulse(t, -2.03, .20);
    const alert = pulse(t, .21, .14) + pulse(t, 1.67, .10) + pulse(t, 2.31, .14);
    const look = 1 + .10 * alert + .065 * glance;
    const pupil = .585 + .10 * alert + .14 * stalk + .085 * glance - .045*rubbing;
    function eye(cx, cy, width, height, farSide) {
      const lag = farSide ? .014 : 0;
      // The eye facing the butterfly peeks first. Keep the other lid shut
      // behind the moving paw, then snap both eyes open as the ears prick.
      const peek = farSide ? .61*pulse(t,-2.07,.17) + smooth(-1.99,-1.82,t) - smooth(-1.64,-1.46,t) : .24*pulse(t,-1.93,.1);
      const shut = t < 0 ? 1 - peek - smooth(-.71 + (.04 - lag * 3), -.52, t)
        : blink(t - lag, 1.535, 1.554, .061)
        + blink(t - lag, 2.695, 2.765 + (farSide ? .034 : 0), .072)
        + blink(t, 3.247, 3.284, .064);
      const op = 1 - shut;
      const sleepy = smooth(-1.98,-1.82,t) - smooth(-1.60,-1.45,t);
      const dx = mix((Math.cos(gaze)*watch + sleepy*1.17) * width*.305, width*.43, sit);
      const dy = mix((Math.sin(gaze)*watch + sleepy*1.31) * height*.28, height*.22, sit);
      ctx.save();
      ctx.translate(cx, cy);
      if (!farSide && rubbing) ctx.globalAlpha *= 1-smooth(-1.92,-1.81,t)+smooth(-1.51,-1.4,t);
      ctx.rotate(-.09 + (farSide ? .51 : -.39) * shut * doze + .06*close
        - (farSide ? .34 : .08)*rubbing + (farSide ? 1.08 : .12)*stretch);
      if (op > .22) {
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
        oval(dx, dy, width * pupil, height * (.695 + .08 * alert + .09 * stalk), ink);
        const catchlight = 2.08 - .83*close - 1.15*sit;
        oval(dx + width * .235, dy - height * .305, catchlight, catchlight, cream);
        if (shut > 0) {
          ctx.strokeStyle = cream;
          ctx.lineWidth = (t < 0 ? 1.35 : 3) * shut;
          ctx.stroke(lids);
        }
      } else {
        ctx.scale(width / 13, 1);
        fill('M-11 2C-6 -4 5 -4 11 2Q1 -1.6 -11 2Z', cream);
      }
      ctx.restore();
    }
    // Carry the two open eyes into the three-quarter portrait. The bright
    // centers of the printed eyes lie on one diagonal through the tilted head.
    const farX = mix(mix(-23 - 11 * turn, -18.5, sit) - 2.2*rubbing, -36, stretch);
    const nearX = mix(mix(17 - 14 * turn, 24, sit) - 4*close, -10, stretch);
    eye(farX, -1 + 7*sit + 6*close - 19*stretch,
      mix((14 - 3 * turn) * look, 10.6, sit) - 1.65*close + stretch - 2.8*rubbing,
      mix(17 * look, 13.8, sit) - 5*close, true);
    eye(nearX, 6*sit + 5*close - 9*stretch,
      mix(15 * look, 10.4, sit) - 2.65*close + 2*stretch,
      mix(18 * look, 14, sit) - 5*close, false);
    const nose = mix(mix(-4 - 15 * turn, 2.8, sit) - 3*close, -35, stretch);
    const noseY = 12 + 9*sit + 5*close + 2*rubbing - 19*stretch;
    ctx.save();
    ctx.translate(nose, noseY);
    ctx.rotate(.27*stretch);
    ctx.scale(1+.25*sit,1+.28*sit);
    fill('M-3.4 0q2-1.45 6.4-.58q1.4.38.55 1.25l-2.94 3.18q-.5.6-1.31-.32l-2.8-2.37q-.85-.76.10-1.16Z', cream);
    ctx.restore();
    if (yawn > .02) {
      ctx.save();
      ctx.translate(nose, noseY+8);
      ctx.scale(Math.sqrt(yawn), yawn);
      fill('M-7 0Q-4 5 0 1C4 8 12 5 14 11C17 23 10 33 1 33C-6 33 -4 22 -5 13Z', '#1a1413');
      line('M-6 1Q-3 5 0 1Q2 5 8 6Q13 6 13 10M-1 2L-2 -3', '#ae8962', .5);
      fill('M-6 2L-3 7L-3 2M1 28C-3 27 -4 18 6 13Q9 11 13 12C15 22 8 32 1 28Z', '#fe996f');
      fill('M9 13Q4 16 4 24Q5 18 11 12Z', '#b34d30');
      fill('M-7 1L-3.7 7L-3.2 2Z', cream);
      ctx.restore();
    } else if (glance > 0) {
      ctx.save();
      ctx.globalAlpha *= glance;
      line(`M${nose - 6} 18 q3 4 6 0 q3 4 6 0`, cream, 1.65);
      ctx.restore();
    }
    // A single swept brush mark changes colour at the cheek contour.
    for (const side of [-1, 1]) {
      ctx.save();
      if (side > 0) ctx.globalAlpha *= (1 - smooth(-2.0,-1.8,t) + smooth(-1.53,-1.34,t)) * (1-sit);
      const whiskers = new Path2D();
      for (const n of [-1,0,1]) {
        const left = side < 0;
        const opened = smooth(-.71,-.53,t);
        const root = left ? -41 - 5*stretch : mix(9-1.5*n-14*stretch,29-3*n,opened);
        const height = (left ? 9 - 7*doze - 12*stretch : 17 - 8*stretch) + 3.4*n;
        const x0 = mix(side*46,root,close);
        const y0 = mix(13 + n*5, height, close) - sit*7;
        const dx = side * mix(17+17*sit, left ? 25 + 6*n*stretch : 27-3*n+8*stretch-6*opened, close);
        const end = y0 + n*(5 + 2*close + 3*stretch + 11*sit) + (rush - stalk)*2 + close + (left ? -8 : 8)*stretch;
        const taper = 1.25 - .52*close - .50*sit;
        const control = y0+n*5-3.6*close - (left ? 7 : -2)*stretch;
        whiskers.moveTo(x0, y0);
        whiskers.quadraticCurveTo(x0+dx*.55, control-taper, x0+dx, end);
        whiskers.quadraticCurveTo(x0+dx*.55, control+taper, x0, y0+.17);
      }
      ctx.fillStyle = night ? cream : ink;
      ctx.fill(whiskers);
      if (close && (side > 0 || !doze)) {
        ctx.clip(new Path2D(outline));
        ctx.fillStyle = cream;
        ctx.globalAlpha *= close;
        ctx.fill(whiskers);
      }
      ctx.restore();
    }
    ctx.restore();
    scarf(x + knot * sx * Math.cos(r) - knotY * sy * Math.sin(r), y + knot * sx * Math.sin(r) + knotY * sy * Math.cos(r), wind, t, sit);
  }

  function kitten(pose, t, target, lift) {
    const [x, y, angle, sx, sy, hx, hy, fx, fy, bx, by, f2x, f2y, b2x, b2y, wind] = pose;
    const sit = smooth(2.88, 3.57, t);
    // Keep the weight on the soles as the last step disappears into the print.
    const contact = (1 - smooth(0, 12, lift)) * (1 - smooth(3.45, 3.62, t));
    if (contact) {
      ctx.save();
      const shade = night ? '#04162c69' : '#25456a35';
      for (const [px, py] of [[fx, fy], [f2x, f2y], [bx, by], [b2x, b2y]]) {
        ctx.globalAlpha = contact * (1 - smooth(0, 9, -py));
        oval(px, 0, 15, 2.3, shade);
      }
      ctx.globalAlpha = contact * smooth(2.88, 3.08, t);
      oval(6, 0, 80, 5, shade);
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
    else leg(sx - 8, sy, f2x, f2y, false, true, sit, air, t);
    body(sx, sy, hx, hy, sit, smooth(3.4, 3.62, t), t);
    leg(hx, hy, bx, by, true, false, sit, air, t);
    if (curled) tail(hx, hy, t, sit, true);
    if (!rub) leg(sx, sy, fx, fy, false, false, sit, air, t);
    face(x, y, angle, wind, t, smooth(3.19, 3.54, t), target);
    if (rub) foreleg(sx, sy, fx, fy, false, t);
    if (close) {
      ctx.save();
      ctx.globalAlpha = close;
      fingers(f2x, f2y, true, t);
      fingers(fx, fy, false, t);
      ctx.restore();
    }
    // The same three little rays as the signature on the landing page.
    const peek = pulse(t, .17, .12) + pulse(t, 1.69, .13);
    if (peek > 0) {
      ctx.save();
      ctx.translate(x + 58, y - 45);
      ctx.scale(peek, peek);
      fill('M0 0Q4 -22 8 -23T3 0Z M10 4Q25 -15 27 -10T11 7Z M16 13Q35 8 34 13T15 16Z', '#ffb918');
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
  // Left to right, the four impressions match the illustrations in the gallery.
  const seals = [
    'M-17 -15H17V9H-17ZM-9 16H9M0 10V16M-8 -6V-4M8 -6V-4M-5 0Q0 5 5 0',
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
  }
  // Each new tread grows from the preceding corner. The sleeping kitten
  // remains on the very same sill when the camera pulls back.
  const closeUp = t => 1 - smooth(-.97, 0, t);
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
    return steps[0];
  }

  function daisies(t) {
    ctx.save();
    ctx.transform(1, 0, -.12 + .1 * Math.sin(5 * t), 1, 0, 0);
    fill('M-13 0Q-18 -27 -28 -33Q-14 -27 -7 -8Q-14 -36 -5 -52Q-9 -27 0 -5Q8 -36 28 -40Q16 -30 10 -7Q29 -24 42 -17Q26 -13 20 0Z', night ? '#217487' : '#39a791');
    fill('M-16 0Q-28 -15 -37 -15Q-14 -17 -6 -3Q-2 -29 12 -44Q3 -18 4 -6Q10 -18 23 -17L12 0Z', night ? '#80aa79' : '#9acb52');
    for (const [x,y,size] of [[-14,-42,1],[14,-28,.73]]) {
      line(`M1 -2 Q${x * .3} ${y * .72} ${x} ${y}`, '#247674', 2);
      for (let p = 0; p < 7; p++) {
        const a = p * tau / 7 + t * .17;
        oval(x + Math.cos(a) * size * 8, y + Math.sin(a) * size * 6, size * 6, size * 3.4,
          x < 0 ? '#ffc425' : '#fffdf0', a);
      }
      oval(x, y, size * 4.5, size * 3.8, x < 0 ? '#ed7917' : '#ffb800');
    }
    ctx.restore();
  }

  function staircase(t, step, lift, left, bottom, unit) {
    if (t >= 3.18) return;
    ctx.save();
    ctx.translate(left, bottom);
    ctx.scale(unit, unit);
    const top = stone(t);
    if (top.size) {
      ctx.save();
      ctx.translate(top.l - stride * .5 - 18, top.y + 9);
      ctx.scale(top.size, top.size);
      daisies(t);
      ctx.restore();
    }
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
        ctx.translate(i * stride + (3 - step - i) * stride * .31 - 4, i * rise);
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

    // Leave the progress bar clear as the camera pushes in.
    const fade = smooth(2.64, 3.18, t);
    const edge = mix(home.progressTop - 24, bottom - 64 * unit, fade);
    const feather = mix(24, 120, fade) * scale;
    ctx.fillStyle = wash(edge - feather, feather, paper + '00', paper);
    ctx.fillRect(0, edge - feather, width, height);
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
    skyHover = mix(skyHover, active, .17);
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

  // Sample earlier positions along the flight path for the trail.
  function trail(t, left, bottom, unit, sun, bug) {
    if (t < -1.7 || t > 4.72) return;
    ctx.save();
    ctx.globalAlpha = .84 * (1 - smooth(4.33, 4.72, t));
    let last = bug;
    for (let i = 1; i <= 19; i++) {
      const u = 1 - i / 20;
      const past = t - (night ? .011 : .018) * i;
      if (past < -1.7) break;
      const p = insectPosition(past, left, bottom, unit, sun);
      if (night) ctx.globalAlpha = .65 * u * (1 - smooth(4.33, 4.72, t));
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

  function insectPosition(t, left, bottom, unit, sun) {
    if (t < 0) {
      const idle = 1 - smooth(-2.26, -1.84, t);
      const [x, y] = sample([
        [sleeping, -141, -52], [-2.15,-139,-54], [-1.88,-133,-97],
        [-1.53,-96,-140], [-1.31,-127,-155], [-1.01,-143,-103],
        [-.72,-120,-67], [-.58,-108,-77], [-.48,-132,-100],
        [-.28,-119,-147], [0, -stride*.75, -rise*.75 - (night ? 117 : 103)]
      ], t);
      return {
        x: left + (3 * stride + x + idle * (9 * Math.sin(2 * breeze) - pet * 5)) * unit,
        y: bottom + (3 * rise + y + idle * (12 * Math.cos(2.7 * breeze) - 18 * pet)) * unit,
        hop: 0, lean: 0, pen: 0
      };
    }
    const [ahead, up] = sample([
      [0, .75, 103], [.18, .55, 84], [.29, .584, 39], [.32, .617, 54], [.43, .84, 104],
      [.66, 1.14, 161], [.94, 1.61, 117], [1.20, 1.95, 142],
      [1.44, 2.64, 104], [1.68, 2.51, 85], [1.82, 2.59, 69],
      [2.05, 2.81, 136], [2.24, 3.00, 152], [2.30, 3.054, 148],
      [2.42, 3.46, 214], [2.68, 3.61, 143], [2.85, 3.6, 122],
      [3.09, 3.65, 178], [3.57, 3.66, 184], [4.26, 3.78, 160]
    ], t);
    const arc = (1 - wide) * smooth(2.58, 3.06, t) * (1 - smooth(3.06, 3.65, t));
    const hover = {
      x: left + (3 - ahead) * stride * unit + arc * 117 * scale,
      y: bottom + ((3 - ahead) * rise - up) * unit + arc * 32 * scale
    };
    if (night) {
      // Dodge the paw in open space, then skirt the moon as the coast appears.
      const fromBelow = wide < .8;
      const orbit = fromBelow ? smooth(1.86, 2.14, t) : smooth(2.42, 2.82, t);
      const angle = fromBelow
        ? 2 + 3.88 * smooth(2.26, 2.96, t) - (portraitCoast.matches ? .84 : 2.5) * smooth(3.04, 3.76, t)
        : -.66 - 2.24 * smooth(2.87, 3.93, t);
      const landing = smooth(2.78, 3.58, t);
      const radius = mix(sun.r + (fromBelow ? 42 : 70) * scale, home.sun.r + 40 * scale, landing);
      const cx = mix(sun.x, home.sun.x, landing);
      const cy = mix(sun.y, home.sun.y, landing);
      // Flatten the arc slightly on smaller phones to clear the sound control.
      const x = cx + Math.cos(angle) * Math.min(radius, cx - 32 * scale);
      const y = cy + Math.sin(angle) * Math.min(radius, cy - home.clearance);
      hover.x = mix(hover.x + 6 * Math.sin(11 * t) * scale, x, orbit);
      hover.y = mix(hover.y - (8 + 6 * Math.cos(14 * t)) * scale, y, orbit);
    }
    // Leave the kitten along the underside of the title, then draw the underline.
    const [start, end] = home.pen;
    const fly = smooth(3.78, 4.32, t);
    const pen = smooth(4.32, 4.65, t);
    const hop = smooth(4.65, 4.84, t);
    let point = hover;
    if (hop > 0) {
      const bend = {x: Math.max(end.x, home.rayX) + 14 * scale, y: (end.y + home.rayY) / 2};
      point = curve(end, bend, {x: home.rayX, y: home.rayY}, hop);
    } else if (fly === 1) {
      point = {
        x: mix(start.x, end.x, pen),
        y: mix(start.y, end.y, pen) - Math.sin(pen * Math.PI) * 3 * scale
      };
    } else if (fly > 0) {
      const bend = {
        x: mix(hover.x, start.x, .68) - (1 - wide) * 54 * scale,
        y: Math.max(hover.y, start.y) + 42 * scale
      };
      point = curve(hover, bend, start, fly);
    }
    return {...point, pen, hop, lean: smooth(4.22, 4.34, t) * (1 - hop)};
  }

  // Match the free-running wing beat to the chase without a phase jump.
  function flutter(t, frequency, offset = 0) {
    const beat = Math.sin(t * frequency + offset);
    return t >= -1.25 ? beat : mix(Math.sin(breeze * frequency + offset), beat, smooth(-1.7, -1.25, t));
  }

  // The glowing abdomen is the point the kitten watches and the tip of the pen.
  function firefly(t, position) {
    const light = .5 + .5 * flutter(t, 7.6, -.4);
    const writing = smooth(4.05, 4.35, t);
    const fade = 1 - smooth(4.78, 4.98, t);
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
      const beat = .5 + .5 * flutter(t, 53);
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

  function butterfly(t, position) {
    const size = 1 - smooth(4.76, 4.94, t);
    if (!size) return;
    ctx.save();
    ctx.translate(position.x, position.y);
    const s = size * mix(scale, nest.unit * .68, closeUp(t)) * (1.25 + .17 * flutter(t, 11));
    // Lean into the stroke while writing, then settle at the angle of the rays.
    ctx.rotate(-.53 + flutter(t, 8) * .35 + position.lean * .5 + position.hop * 1.3);
    ctx.scale(s, s);
    ctx.scale(.75 + .25 * flutter(t, 35), 1);
    line('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0 M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', '#fff7d6', 3);
    fill('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0Z', '#ff9814');
    fill('M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', '#ffbf10');
    ctx.restore();
  }

  function measure() {
    night = page.hasAttribute('data-night');
    ink = pigment();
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
    const point = (dx, dy, r) => ({
      x: bounds.left + dx * px, y: bounds.bottom - dy * px, r: r * px
    });
    const anchor = mobile ? point(494, 191, 2.08) : point(1400, 118, 2);
    home = {
      ...anchor,
      progressTop: progress.getBoundingClientRect().top,
      clearance: stage.querySelector('.audio').getBoundingClientRect().bottom + 26 * scale,
      sun: mobile ? point(187, 632, 80) : point(1101, 550, 83),
      rayX: ray.left + ray.width / 2,
      rayY: ray.top + ray.height / 2,
      pen: underline()
    };
    prepare();
  }

  // Ends of the main stroke of the 120 × 18 #underline symbol, as `.name .stroke`
  // places it. Pinning two empty spans to the name gives screen points that follow
  // the tilted, skewed lettering exactly.
  function underline() {
    const name = document.querySelector('.name');
    return [['-1.17%', '-.035em'], ['104.25%', '.023em']].map(([left, bottom]) => {
      const pin = document.createElement('span');
      pin.style.cssText = `position:absolute;left:${left};bottom:${bottom}`;
      name.append(pin);
      const {left: x, top: y} = pin.getBoundingClientRect();
      pin.remove();
      return {x, y};
    });
  }

  // Reuse the gallery's ink filters. The browser can move the three layers
  // independently without repainting a full-size canvas for each colour.
  function prepare() {
    const key = (night ? 'night' : 'day') + (portraitCoast.matches ? '-mobile' : '');
    if (key === plateKey) return;
    press?.remove();
    plateKey = key;
    press = document.createElement('div');
    press.className = 'press';
    for (const name of night ? ['b', 'g', 'r'] : ['y', 'm', 'c']) {
      const plate = new Image();
      plate.alt = '';
      plate.src = 'assets/' + key + '.webp?v=2';
      plate.style.filter = 'url(#plate-' + name + ')';
      press.append(plate);
    }
    coast.append(press);
  }

  // Stagger the alignment, never the colour. The full painting underneath keeps
  // the sun, moon and scarf their own colours throughout the print.
  const drift = [[-3, 1], [2, -2], [1, 2]];
  function print(t) {
    if (!press) return;
    if (t < 3.28 || t >= 4.08) {
      press.style.opacity = 0;
      return;
    }
    // A slow load or a rotation can miss the first pass. Let the coast show
    // through directly instead of introducing colour fringes halfway in.
    if (!press.firstChild.complete || !press.firstChild.naturalWidth) {
      press.remove();
      press = null;
      return;
    }
    press.style.opacity = .55 * (1 - smooth(3.62, 4.08, t));
    for (const [i, [dx, dy]] of drift.entries()) {
      const offset = home.r * (1 - smooth(3.16 + i * .08, 3.82 + i * .08, t));
      press.children[i].style.transform = `translate(${dx * offset}px, ${dy * offset}px)`;
    }
  }

  // The star on the last step becomes an aperture. Keep it behind the moving
  // kitten until the drawing matches the paws of the printed cat underneath.
  const windowShape = new Path2D('M0 -1C.2 -.44 .44 -.2 1 0C.44 .2 .2 .44 0 1C-.2 .44 -.44 .2 -1 0C-.44 -.2 -.2 -.44 0 -1Z');
  function revealCoast(t, x, y, unit) {
    if (t <= 2.64) return;
    const press = smooth(2.64, 3.45, t);
    const reach = Math.hypot(width, height) * 2.05;
    ctx.save();
    ctx.translate(x - (35 - 26 * press) * unit, y + (55 - 137 * press) * unit);
    ctx.rotate((press - 1) * .56);
    const layer = (r, color) => {
      if (!r) return;
      ctx.save();
      ctx.scale(r, r);
      if (!color) ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = color || '#000';
      ctx.fill(windowShape);
      ctx.restore();
    };
    const size = at => smooth(at, at + .65, t) ** 2 * reach;
    layer(size(2.64), '#ffe393');
    layer(size(2.68), '#f69b2a');
    layer(size(2.73), night ? '#106995' : '#28abc0');
    layer(size(2.78), night ? '#0b234a' : '#fff4d5');
    layer(size(2.86), night ? '#1b4470' : '#ffdda0');
    layer(size(2.9), night ? '#112e55' : '#fff8de');
    const hole = size(3.32);
    if (hole) {
      layer(hole * 1.22, '#ffc339');
      layer(hole * 1.17, night ? '#3876ab' : '#fffef2');
      layer(hole * 1.08, '#f8ce66');
      layer(hole, null);
    }
    ctx.restore();
  }

  function flash(t, x, y) {
    const u = clamp((t - 2.64) / .88);
    if (u === 0 || u === 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - smooth(.43, 1, u);
    for (let i = 0; i < 32; i++) {
      const angle = i * tau / 32 + u * .27;
      const radius = (64 + (i % 5 * 87 + 170) * (1 - (1 - u) ** 2)) * scale;
      star(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius,
        (4 + i % 4 * 4) * scale, i % 3 ? '#ffb326' : '#fffbee', angle + u);
    }
    ctx.restore();
  }

  // Leave a little ink stamp where the viewer taps during the climb.
  const prints = [];
  function stamp(event) {
    if (time > 2.9) return;
    if (prints.length === 6) prints.shift();
    const side = prints.length % 2 ? -1 : 1;
    prints.push({x: event.clientX / width, y: event.clientY / height, at: time, side});
    const step = jumps.filter(jump => time >= jump.end).length;
    music?.play([[74, 76, 79, 81][step]]);
  }

  function footprints(t) {
    while (prints.length && t - prints[0].at >= .65) prints.shift();
    for (const {x, y, at, side} of prints) {
      const u = (t - at) / .65;
      const size = (1 + .24 * pulse(u, .23, .15)) * smooth(0, .19, u) * Math.max(.86, scale);
      if (!size) continue;
      ctx.save();
      ctx.translate(x * width, y * height - 32 * u);
      ctx.rotate(side * (.42 - .22 * u));
      ctx.scale(size, size);
      ctx.globalAlpha = 1 - smooth(.38, 1, u);
      const color = night ? '#ffdf87' : '#f37532';
      for (const s of [-1,1]) {
        oval(5 * s, -10, 3.6, 5, color, .26 * s);
        oval(13 * s, -3, 3.1, 4.7, color, .48 * s);
        star(23 * s, -15 - 14 * u + 7 * s, 6, '#ffc019');
      }
      fill('M-10 8C-10 5 -5 -3 0 -3S10 5 10 8C10 16 4 12 0 12S-10 16 -10 8', color);
      ctx.restore();
    }
  }

  function draw(t) {
    const {step, lift, pose} = motion(t);
    // Carry the last landing into the push, then coast to a stop without
    // shifting the kitten sideways as the painted silhouette comes through.
    const travel = clamp((t - 2.64) / .94);
    const push = 1 - (1 - travel) ** 3 * (1 + 3 * travel);
    const [phone, desktop] = sample([[0,0,0],[.43,0,0],[.60,.03,.01],[.98,.245,.13],[1.12,.317,.21],
      [1.49,.55,.42],[1.68,.6,.463],[1.98,.65,.50],[2.25,.776,.624],[2.66,.94,.803],[3.14,1,1]], t);
    const follow = mix(phone, desktop, wide);
    const start = Math.min(width / 2 + 1.5 * stride * scale, width - 212 * scale);
    const close = closeUp(t);
    const unit = mix(mix(scale * (1 + .045 * smooth(1.97, 3.05, t)), home.r, push), nest.unit, close);
    const stairsX = mix(start - 3 * stride * scale, width * .46, follow);
    const stairsY = height / 2 + scale * (12 - 1.5 * rise + follow * (75 - wide * 30));
    const left = mix(mix(stairsX, home.x, push), nest.x - 3 * stride * nest.unit, close);
    const bottom = mix(mix(stairsY, home.y, push), nest.y - 3 * rise * nest.unit, close);
    const catX = left + (3 - step) * stride * unit;
    const catY = bottom + ((3 - step) * rise - lift) * unit;
    const sun = {
      x: width * (.18 + follow * .055),
      y: height * (.21 + .025 * wide),
      r: (56 + 10 * push) * scale
    };

    print(t);
    ctx.clearRect(0, 0, width, height);
    if (t < 3.97) {
      if (t < 3.48) {
        // The coast only appears through the opening star after the last landing.
        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, width, height);
        sky(t, catX, catY, unit);
        staircase(t, step, lift, left, bottom, unit);
      }
      revealCoast(t, left, bottom, unit);
      flash(t, left, bottom - 70 * unit);
    }

    const bug = insectPosition(t, left, bottom, unit, sun);
    trail(t, left, bottom, unit, sun, bug);
    // The kitten settles over the painted paws before the ink texture takes over.
    const vanish = smooth(3.62, 3.94, t);
    if (vanish < 1) {
      ctx.save();
      ctx.translate(catX, catY);
      ctx.scale(unit, unit);
      kitten(pose, t, {x: (bug.x - catX) / unit, y: (bug.y - catY) / unit}, lift);
      dreams(t);
      ctx.restore();
    }
    if (vanish < 1) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      // Fade the entire drawing to keep the limbs from showing through the fur.
      erase(vanish);
    }
    if (night) firefly(t, bug);
    else butterfly(t, bug);
    footprints(t);
    if (!wakeButton.hidden) return;
    page.style.setProperty('--sky-in', smooth(3.18, 3.85, t));
    page.style.setProperty('--title-in', smooth(3.62, 4.25, t));
    page.style.setProperty('--page-in', smooth(4.16, 4.92, t));
    page.style.setProperty('--line-in', bug.pen && mix(.017, .975, bug.pen) + .025 * bug.hop);
    page.style.setProperty('--rays-in', smooth(4.77, 4.98, t));
    const fadeControls = 3.7;
    progress.value = clamp((t - sleeping) / (fadeControls - sleeping));
    stage.style.setProperty('--control-opacity', 1 - smooth(fadeControls, 4.16, t));
    page.dataset.opening = t > 4.16 ? 'exiting' : 'playing';
  }

  function erase(amount, mask = '#000') {
    if (amount <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    // destination-out multiplies by the fill alpha too. Never inherit the grain.
    ctx.fillStyle = mask;
    ctx.globalAlpha = amount;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Seconds on the drawing timeline.
  const beats = [
    [-2.19, [69]], [-1.83, [74]], [-1.63, [76]], [-1.19, [62,69], .47], [-.55, [74,81]],
    [0, [50, 57, 66]], [.54, [69]], [.98, [54, 74], .16], [1.14, [76]],
    [1.49, [55, 79], .18], [1.80, [76]], [2.06, [69, 74, 76], .58],
    [2.64, [50, 57, 66, 81], .25], [3.19, [67, 74, 79], .86],
    [3.76, [66]], [4.31, [62, 69, 74], .44], [4.78, [81, 86]]
  ];
  // Give the two small gestures time to read without slowing the chase.
  const speed = 1200; // milliseconds per drawing second
  const wakingSpeed = 1390;
  const ready = -.62;
  const wakingDuration = (ready - sleeping) * wakingSpeed;
  let frame, started, lastFrame, controls, resized, time;
  function cue(t) {
    const beat = beats.findLast(([at]) => at <= t);
    if (beat && time < beat[0]) music?.play(beat[1], .072, beat[2]);
    time = t;
  }

  function finish() {
    controls?.abort();
    cancelAnimationFrame(frame);
    delete page.dataset.opening;
    skyButton.hidden = wakeButton.hidden = true;
    prints.length = 0;
    stage.style.removeProperty('--control-opacity');
    for (const key of ['title', 'page', 'line', 'rays', 'sky']) page.style.removeProperty('--' + key + '-in');
    canvas.width = canvas.height = 0;
    press?.remove();
    press = plateKey = undefined;
    controls = started = lastFrame = undefined;
  }

  function animate(now) {
    try {
      const waiting = !wakeButton.hidden;
      if (resized || night !== page.hasAttribute('data-night')) {
        grain ??= paperGrain();
        measure();
        resized = false;
      } else if (waiting && now - lastFrame < 1000 / 32) {
        frame = requestAnimationFrame(animate);
        return;
      }
      breeze = now / 1000;
      if (waiting) {
        lastFrame = now;
        pet = mix(pet, now - petAt < 740 ? 1 : 0, .20);
        draw(sleeping);
        frame = requestAnimationFrame(animate);
        return;
      }
      started ??= now;
      const elapsed = now - started;
      let t = elapsed < wakingDuration ? sleeping + elapsed / wakingSpeed
        : ready + (elapsed - wakingDuration) / speed;
      // A cold first paint can take longer than the entire paw flick. Absorb
      // that stall, then recover gradually, keeping the score on the same beat.
      if (lastFrame !== undefined) {
        const advance = (now - lastFrame) / (time < ready ? wakingSpeed : speed);
        const limit = time < 3.94 ? .05 : Infinity;
        const paced = time + Math.min(advance * 1.12, limit);
        // Bound the delay on persistently slow devices to one swat (384 ms).
        t = Math.max(t - .32, Math.min(t, paced));
      }
      lastFrame = now;
      if (t >= 5) return finish();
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
    skyButton.hidden = wakeButton.hidden = true;
    page.dataset.opening = 'playing';
    lastFrame = undefined;
    music?.play([62, 66], .085, .16);
  }

  function play(event) {
    if (controls) return;
    if (scrollY > 1) window.scrollTo({ top: 0, behavior: 'instant' });
    page.dataset.opening = 'sleeping';
    skyButton.hidden = wakeButton.hidden = false;
    if (event?.detail === 0) wakeButton.focus({preventScroll: true});
    time = sleeping;
    petAt = -Infinity;
    pet = skyHover = 0;
    progress.value = 0;
    controls = new AbortController();
    const options = { signal: controls.signal };
    const requestMeasure = () => { resized = true; };
    window.addEventListener('resize', requestMeasure, options);
    window.addEventListener('pagehide', finish, options);
    window.addEventListener('hashchange', finish, options);
    window.addEventListener('pointerdown', () => {
      if (page.dataset.opening === 'exiting') finish();
    }, options);
    window.addEventListener('scroll', () => { if (scrollY > 1) finish(); }, options);
    window.addEventListener('keydown', event => {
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
      if (nest && event.clientY < nest.y && Math.abs(event.clientX - nest.x) < 104 * nest.unit) {
        petAt = performance.now();
        if (event.type === 'pointerdown') pet = 1;
      }
    }
    wakeButton.addEventListener('pointermove', stroke, options);
    wakeButton.addEventListener('pointerdown', stroke, options);
    skyButton.addEventListener('click', switchTheme, options);
    canvas.addEventListener('click', event => {
      if (wakeButton.hidden) stamp(event);
      else wake();
    }, options);
    document.fonts.ready.then(requestMeasure);
    requestMeasure();
    // Start the clock on the first frame the browser can actually present.
    frame = requestAnimationFrame(animate);
  }

  if (!ctx || typeof switchTheme !== 'function') return finish();
  replay.hidden = false;
  replay.addEventListener('click', play);
  if (page.dataset.opening === 'pending') {
    if (reduced.matches || (location.hash && location.hash !== '#home')) finish();
    else play();
  }
})();
