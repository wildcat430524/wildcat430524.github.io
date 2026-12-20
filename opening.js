// A little flipbook for the coast. All poses, camera motion and ink share one clock.
(() => {
  'use strict';
  const page = document.documentElement;
  const stage = document.querySelector('.opening');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const skip = stage.querySelector('.skip-intro');
  const route = stage.querySelector('.route');
  const slider = route.querySelector('input');
  const plane = route.querySelector('svg');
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
    [2.225, -76,-112, 10,  -52,-69, 42,-49,  -132,-50, 105,  0,  -71,-23,  73, 10,    3],
    [2.305, -73,-110,  5,  -54,-61, 45,-57,  -148,-80,  97, -5,  -69, -6,  58,  2,   -4],
    [2.355, -73,-110,  9,  -51,-60, 45,-63,  -140,-73,  74, -7,  -78, -8,  32,-13,  -11],
    [2.43,  -67, -94,  1,  -39,-52, 37,-78,  -101,-21,  42, -9,  -79,-25,   9,-19,  -19],
    [2.53,  -63, -80,-14,  -31,-47, 25,-85,   -86,  9,  22,-26,  -49, -4,   1,-29,  -35],
    [2.64,  -54, -76,-11,  -24,-46, 34,-72,   -69,  0,  33,-23,  -32,-11,  13,-33,  -32],
    [2.682, -63, -59, -5,  -38,-29, 32,-57,   -69,  0,  39,-11,  -34,  0,  13,-20,  -28],
    [2.732, -68, -51,  0,  -43,-21, 19,-33,   -69,  0,  36,  0,  -34,  0,  10, -6,  -18],
    [2.80,  -67, -55,  1,  -43,-23, 22,-30,   -69,  0,  36,  0,  -34,  0,   9,  0,   -4],
    [2.86,  -65, -62,  6,  -42,-26, 24,-30,   -69,  0,  36,  0,  -34,  0,   9,  0,   -6],
    // Catch the viewer's eye for a beat, then place each paw on the keyboard.
    [2.975, -45,-108, 19,  -23,-59, 33,-36,   -69,  0,  36,  0,  -34,  0,   9,  0,    7],
    [3.07,  -24,-125,-11,   -9,-74, 44,-32,   -51,-10,  36,  0,  -34,  0,   9,  0,   -8],
    [3.19,  -24,-124,-11,   -9,-74, 44,-32,   -50,  0,  36,  0,  -34,  0,   9,  0,  -10],
    [3.275, -30,-117,  2,   -7,-74, 48,-32,   -50,  0,  36,  0,  -52,-19,  10,  0,  -14],
    [3.38,  -35,-135,-15,   -6,-91, 53,-33,   -45,-22,  40,  0,  -69,-11,  16,  0,  -17],
    [3.485, -30,-130,-26,   -6,-94, 55,-32,   -44,-10,  47, -1,  -70,-18,  40, -2,  -16],
    [3.55,  -28,-136,-23,   -5,-95, 55,-32,   -43,-17,  52, -2,  -70,-13,  62, -4,  -15],
    [3.62,  -28,-136,-23,   -5,-95, 55,-32,   -43,-12,  52, -2,  -70,-14,  62, -4,  -15]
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
    return {step, lift, pose: sample(drawings, t)};
  }

  // Tangents along the tail, five equal lengths. The root counterbalances
  // the hips first. The hook at the tip finishes the gesture a beat later.
  const swishes = [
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
    [3.48, -14,-55,-78, -78, -37], [3.62,-14,-55,-78, -78,  -5],
    [3.86, -14,-55,-78, -75,  -3], [4.14,-14,-55,-78, -75,   2]
  ];
  function tail(x, y, t, sit) {
    const angles = sample(swishes, t);
    let px = x + 19 + 5 * sit, py = y - 8 + 34 * sit;
    let path = `M${px} ${py}`;
    const segment = 30 + 5 * sit - (portraitCoast.matches ? 2 * sit : 0);
    for (const angle of angles) {
      const nx = px + segment * Math.cos(rad * angle);
      const ny = py + segment * Math.sin(rad * angle);
      path += `Q${px} ${py} ${(px + nx) / 2} ${(py + ny) / 2}`;
      px = nx;
      py = ny;
    }
    path += `L${px} ${py}`;
    const weight = mix(18, 22, sit);
    if (night) line(path, '#a6dffc', weight + 3);
    line(path, ink, weight);
  }

  function leg(x, y, px, py, rear, far, sit, air) {
    const color = far ? (night ? '#172540' : '#38373f') : ink;
    const up = Math.max(air, smooth(0, 19, -py)) * (1 - sit);
    const dx = px - x, dy = py - 10 - y;
    const fold = 1 - smooth(24, 86, Math.hypot(dx, dy));
    const reach = rear ? 0 : smooth(42, 82, -dx) * up;
    const scoop = reach * smooth(27, 70, -py);
    // Knees point forward, elbows back. Draw the hock separately from the
    // toes so the leg can fold without shortening the sole against the stone.
    const kx = x + dx * .43 + (rear ? -23 : 17) * fold;
    const ky = y + dy * .48 + (rear ? -6 : 4) * fold + (39 - 13 * air) * scoop;
    const wx = px + (rear ? 17 * fold : 5 + 8 * reach);
    const wy = py - 15 - (rear ? 9 * fold : 1) + 10 * reach + (22 - 7 * air) * scoop;
    const legPath = `M${x} ${y} Q${kx} ${ky} ${(kx + wx) / 2} ${(ky + wy) / 2}
      Q${wx} ${wy} ${px} ${py - 10}`;
    const angle = up * (rear ? .52 * smooth(10, 53, dx) : mix(-.86, .08, reach) + (.81 - .34 * air) * scoop);
    const radius = 13 - 2 * up;
    if (night) {
      line(legPath, '#99cbed', 23);
      oval(px, py - 10, radius + 1.4, 11.4, '#99cbed', angle);
    }
    line(legPath, color, 20);
    if (rear) {
      line(`M${x} ${y} Q${(x + kx) / 2} ${(y + ky) / 2}
        ${(x + 2 * kx + wx) / 4} ${(y + 2 * ky + wy) / 4}`, color, 28);
    }
    ctx.save();
    ctx.translate(px, py - 10);
    ctx.rotate(angle);
    oval(0, 0, radius, 10, color);
    if (!far && !rear) {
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

  function body(sx, sy, hx, hy, sit, settle) {
    const back = `M${sx - 27} ${sy} Q${sx - 18} ${sy - 45} ${sx + 13} ${sy - 37}
      C${sx + 49} ${sy - 38} ${hx + 33} ${hy - 54} ${hx + 37} ${hy - 4}
      Q${hx + 40} ${hy + 32} ${hx + 5} ${hy + 32}`;
    // Settling in, the belly drops onto the rim of the painted mug. The old
    // curve is written as a cubic so the two blend without a jump.
    const cx = sx - 12, cy = sy + 17 + sit * 49;
    const lx = mix(hx + 5, hx - 9, settle), ly = mix(hy + 32, hy + 18, settle);
    const c1x = mix(lx + (cx - lx) * 2 / 3, sx + 25, settle), c1y = mix(ly + (cy - ly) * 2 / 3, sy + 75, settle);
    const c2x = mix(sx - 27 + (cx - sx + 27) * 2 / 3, sx - 40, settle), c2y = mix(sy + (cy - sy) * 2 / 3, sy + 105, settle);
    fill(back + `L${lx} ${ly} C${c1x} ${c1y} ${c2x} ${c2y} ${sx - 27} ${sy}Z`, ink);
    if (night) line(back, '#a9def3', 1.5);
  }

  function scarf(x, y, angle, t, sit) {
    // The knot is bound to the head. The two loose ends lag behind the jump.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * rad);
    // Read the scarf from earlier poses so a reverse scrub gives the same
    // folds as a forward pass. The ends lag the knot by different amounts.
    const then = sample(drawings, t - .075);
    const before = sample(drawings, t - .145);
    const ripple = (Math.sin(t * 12 - .7) * .36 + (then[1] - y + 34) / 76) * (1 - sit);
    const tip = (Math.sin(t * 12 - 2.2) * .52 + (before[1] - y + 34) / 100) * (1 - sit);
    const long = mix(110, 129, sit);
    const red = night ? '#ff491b' : '#ff4817';
    fill(`M0 0 C28 ${-6 + 12 * ripple} 43 ${11 + tip * 12 - sit * 15} ${long - 41} ${15 + tip * 14 + sit * 6}
      L${long - 22 - sit * 7} ${25 + tip * 13}
      C${long - 48} ${15 + tip * 11} 65 ${33 + ripple * 13 + sit * 8} 32 ${15 + ripple * 13}
      Q20 ${5 + ripple * 9} 0 4Z`, '#e63a0e');
    fill(`M-4 3 C19 ${-25 + ripple * 14} 28 ${-6 + ripple * 10} 43 ${-8 + ripple * 9}
      C${long - 48} ${-32 + tip * 12 - sit * 18} ${long - 33} ${-28 + tip * 20 + sit * 8} ${long} ${-15 + tip * 20}
      C${long - 31} ${-20 + tip * 20} ${long - 32} ${13 + ripple * 12} ${long - 62} ${6 + ripple * 10}
      Q26 ${-5 + ripple * 8} 0 6Z`, red);
    oval(0, 0, 9, 10, '#ff591d', -.5);
    ctx.restore();
  }

  function pulse(t, at, halfWidth) {
    return 1 - smooth(0, halfWidth, Math.abs(t - at));
  }

  // Independent ear tips. The near ear hears the wings before the head
  // turns. Flatten both in the air, then let them spring back out of phase.
  const ears = [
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
    const glance = smooth(2.945, 3.035, t) - smooth(3.215, 3.315, t);
    const turn = smooth(.08, .17, t) - .39 * pulse(t, 1.275, .155) - glance;
    const bounce = .68 * pulse(t, 1.048, .076) + .85 * pulse(t, 1.56, .089) + pulse(t, 2.736, .117);
    const rush = pulse(t, .69, .18) + pulse(t, 1.21, .14) + pulse(t, 2.18, .23);
    const stalk = smooth(1.74, 1.83, t) - smooth(1.99, 2.07, t);
    const r = tilt * rad;
    const sx = mix(1, .88, sit) + .088 * bounce - .032 * rush;
    const sy = 1 - .135 * bounce + .032 * rush;
    const cream = night ? '#fff2c8' : '#fffaec';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.scale(sx, sy);
    const [lx, ly, rx, ry] = sample(ears, t);
    const ear1 = mix(lx, -40, sit), top = mix(ly, -73, sit);
    const ear2 = mix(rx, 6, sit), far = mix(ry, -73, sit);
    const outline = `M-54 0 Q-54 -17 -47 -28
      Q${ear1 - 6} ${top} ${ear1} ${top}
      Q${ear1 + 4} ${top - 2} ${-17 + 12 * sit} ${-43 - sit * 5}
      Q0 ${-48 - sit} ${16 - 10 * sit} ${-43 - sit * 5}
      Q${ear2 - 4} ${far - 3} ${ear2} ${far + 1}
      Q${ear2 + 6} ${far + 1} 47 -23
      Q57 -7 54 10 C52 35 22 42 -4 40 Q-55 40 -54 0Z`;
    const knot = mix(42, 43, sit);
    line(`M-30 29 Q-24 50 ${knot} 38`, '#e3310e', 14);
    line(`M-30 29 Q-21 50 ${knot} 36`, '#ff5319', 11);
    if (night) line(outline, '#bde8ff', 3);
    fill(outline, ink);
    if (sit < .5) {
      ctx.save();
      ctx.clip(new Path2D(outline));
      ctx.globalAlpha *= (1 - 2 * sit) * .57;
      const warm = night ? '#51668a' : '#846462';
      fill(`M-43 -33 Q${ear1 + 1} ${top + 4} ${ear1 + 4} ${top + 8} L-28 -42 Q-37 -40 -43 -33`, warm);
      fill(`M27 -42 L${ear2 - 2} ${far + 7} Q${ear2} ${far + 9} 43 -32 Q37 -39 27 -42`, warm);
      ctx.restore();
    }
    // Move the pupils before the muzzle. At full stretch the pupils stay
    // inside the whites, and a closing lid masks the iris instead of scaling it.
    const gaze = Math.atan2(target.y - y, target.x - x) - r;
    const watch = smooth(.033, .095, t) - smooth(2.94, 3.015, t);
    const alert = pulse(t, .21, .14) + pulse(t, 1.67, .10) + pulse(t, 2.31, .14);
    const look = 1 + .10 * alert + .065 * glance;
    const pupil = .585 + .10 * alert + .14 * stalk + .085 * glance;
    function eye(cx, cy, width, height, farSide) {
      const lag = farSide ? .014 : 0;
      const shut = blink(t - lag, 1.535, 1.554, .061)
        + blink(t - lag, 2.695, 2.765 + (farSide ? .034 : 0), .072)
        + blink(t, 3.247, 3.284, .064);
      const op = 1 - shut;
      const dx = mix(Math.cos(gaze) * width * .305 * watch, -width * .32, sit);
      const dy = mix(Math.sin(gaze) * height * .28 * watch, height * .30, sit);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-.09);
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
        oval(dx + width * .235, dy - height * .305, 2.08 * (1 - sit), 2.08 * (1 - sit), cream);
        if (shut > 0) {
          ctx.strokeStyle = cream;
          ctx.lineWidth = 3 * shut;
          ctx.stroke(lids);
        }
      } else {
        line(`M${-width * .77} 1 q${width * .77} -6 ${width * 1.54} 0`, cream, 2.7);
      }
      ctx.restore();
    }
    // Narrow the profile until the eyes coincide with the ink on the coast.
    const focus = smooth(3.3, 3.58, t);
    const reading = smooth(3.5, 3.96, t);
    eye(mix(-23 - 11 * turn, -46, sit), -1 - 6 * sit + focus + 3 * reading,
      mix(mix((14 - 3 * turn) * look, 4, sit), 6, focus) - 2 * reading,
      mix(mix(17 * look, 8, sit), 12, focus) - 4 * reading, true);
    eye(mix(17 - 14 * turn, -23, sit), -sit - 7 * focus + 6 * reading,
      mix(mix(15 * look, 8.5, sit), 12, focus) - 4 * reading,
      mix(mix(18 * look, 10, sit), 14, focus) - 4 * reading, false);
    const nose = mix(-4 - 15 * turn, -46, sit);
    fill(`M${nose - 3.5} 12 q3 -2 7 0 q-3 6 -4 4Z`, cream);
    if (glance > 0) {
      ctx.save();
      ctx.globalAlpha *= glance;
      line(`M${nose - 6} 18 q3 4 6 0 q3 4 6 0`, cream, 1.65);
      ctx.restore();
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(0, -sit * 7);
      ctx.rotate((rush - stalk) * .074);
      line('M47 11 q7 -3 15 -3 M46 17 q7 0 14 4', night ? cream : ink, 2.2 * (1 - .95 * sit));
      ctx.restore();
    }
    ctx.restore();
    scarf(x + knot * sx * Math.cos(r) - 38 * sy * Math.sin(r), y + knot * sx * Math.sin(r) + 38 * sy * Math.cos(r), wind, t, sit);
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
    tail(hx, hy, t, sit);
    const air = smooth(0, 32, lift);
    leg(hx, hy, b2x, b2y, true, true, sit, air);
    leg(sx - 8, sy, f2x, f2y, false, true, sit, air);
    body(sx, sy, hx, hy, sit, smooth(3.4, 3.62, t));
    leg(hx, hy, bx, by, true, false, sit, air);
    leg(sx, sy, fx, fy, false, false, sit, air);
    face(x, y, angle, wind, t, smooth(3.19, 3.54, t), target);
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
  function seal(i, t) {
    const impact = i === 3 ? .05 : jumps[2 - i].end;
    const lit = smooth(impact - .06, impact + .12, t);
    const flash = pulse(t, impact + .1, .24);
    ctx.save();
    ctx.translate((i + .5) * stride, i * rise + 37);
    const s = .76 + .12 * lit + flash * .09;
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
  function stone(t) {
    const x0 = -stride / 2 - depth / 2 - 35;
    const w = stride * 4;
    const h = rise * 3 + 67;
    const edge = night ? '#86aace' : '#fffef3';
    const bevel = night ? '#3d6794' : '#fff8db';
    ctx.save();
    ctx.translate(x0, lip);
    // A short contact shadow grounds the steps on the empty page.
    const shadow = night ? '#04132b' : '#305a83';
    ctx.fillStyle = wash(h, 13, shadow + '29', shadow + '00');
    ctx.fillRect(0, h, w, 13);
    const wall = new Path2D(`M0 0h${stride}${`v${rise}h${stride}`.repeat(3)}V${h}H0Z`);
    ctx.fillStyle = wash(0, h, night ? '#19487a' : '#a4dbf3', night ? '#234b73' : '#e1f2f3');
    ctx.fill(wall);
    ctx.save();
    ctx.clip(wall);
    ctx.globalAlpha *= .24;
    fill('M-10 46L105 3H159L-10 71Z M8 73L150 13H165Z M156 162L358 81H400Z M199 155L408 80H425Z', edge);
    ctx.restore();

    for (const i of [3, 2, 1, 0]) {
      const l = i * stride, r = l + stride, y = i * rise;
      const drop = i === 3 ? h - y : rise;
      const shade = wash(y - lip, rise, night ? '#071e48' : '#217dc5', night ? '#103667' : '#61afe0');
      fill(`M${r - .5} ${y}l${depth + .5} ${-2 * lip}v${drop}l${-depth - .5} ${2 * lip}Z`, shade);
      fill(`M${r} ${y}l${depth} ${-2 * lip}v6l${-depth} ${2 * lip}Z`, night ? '#294c76' : '#ffde8a');
      fill(`M${l} ${y}l${depth} ${-2 * lip}h${stride}l${-depth} ${2 * lip}Z`,
        wash(y - 2 * lip, 2 * lip, night ? '#385e89' : '#ffe399', night ? '#5c83a9' : edge));
      if (i > 0) {
        fill(`M${l} ${y}l${depth} ${-2 * lip}h58l-36 9 13 -1Z`, night ? '#1d416e' : '#92cfed');
      }
      fill(`M${r - 134} ${y - 10}l122 -7 -33 6 -21 -1Z`, edge);
      line(`M${l} ${y}h${stride}l${depth} ${-2 * lip}`, edge, 1.7);
      fill(`M${l} ${y}H${r}v6L${l + 126} ${y + 8}H${l}Z`, bevel);
      fill(`M${l} ${y + 6}H${r}v6L${l + 82} ${y + 15}l14 -2L${l} ${y + 17}Z`, night ? '#143767' : '#6bb7e4');
      seal(i, t);
    }
    ctx.restore();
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
    stone(t);
    ctx.save();
    ctx.translate(-stride * .5 - 18, 9);
    daisies(t);
    ctx.restore();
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

    // Fade the steps from the foot up as the camera pushes in. Leave a
    // margin above the paper plane even when the last landing fills the frame.
    const fade = smooth(2.64, 3.18, t);
    const edge = mix(home.launch.y - 24, bottom - 64 * unit, fade);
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

  // The chase leaves a short ribbon of gilt. Sampling the same curve backwards
  // keeps the trail attached when the visitor winds the story in either direction.
  function trail(t, left, bottom, unit, sun, bug) {
    if (t > 4.72) return;
    ctx.save();
    ctx.globalAlpha = .84 * (1 - smooth(4.33, 4.72, t));
    let last = bug;
    for (let i = 1; i <= 19; i++) {
      const u = 1 - i / 20;
      const p = insectPosition(t - (night ? .011 : .018) * i, left, bottom, unit, sun);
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
    const [ahead, up] = sample([
      [0, .75, 103], [.18, .55, 84], [.29, .584, 39], [.32, .617, 54], [.43, .84, 104],
      [.66, 1.14, 161], [.94, 1.61, 117], [1.20, 1.95, 142],
      [1.44, 2.64, 104], [1.68, 2.51, 85], [1.82, 2.59, 69],
      [2.05, 2.81, 136], [2.24, 3.04, 155], [2.30, 3.116, 152],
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

  // The glowing abdomen is the point the kitten watches and the tip of the pen.
  function firefly(t, position) {
    const light = .5 + .5 * Math.sin(t * 7.6 - .4);
    const writing = smooth(4.05, 4.35, t);
    const fade = 1 - smooth(4.78, 4.98, t);
    if (!fade) return;
    ctx.save();
    ctx.translate(position.x, position.y);
    ctx.scale(scale, scale);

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
      ctx.rotate(-.42 + .28 * Math.sin(t * 9) + .88 * pulse(t, 2.84, .38));
      ctx.scale(size, size);
      line('M-2 -13 Q-4 -19 -8 -18 M2 -13 Q4 -19 8 -18', '#ffe896', 1.3);
      oval(0, -7, 4.9, 6.2, '#f7a646');
      oval(0, -12, 4.2, 3.8, ink);
      oval(-1.5, -13, .95, .95, '#fffce1');
      const beat = .5 + .5 * Math.sin(t * 53);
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
    const s = size * scale * (1.25 + .17 * Math.sin(t * 11));
    // Lean into the stroke while writing, then settle at the angle of the rays.
    ctx.rotate(-.53 + Math.sin(t * 8) * .35 + position.lean * .5 + position.hop * 1.3);
    ctx.scale(s, s);
    ctx.scale(.75 + .25 * Math.sin(t * 35), 1);
    line('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0 M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', '#fff7d6', 3);
    fill('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0Z', '#ff9814');
    fill('M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', '#ffbf10');
    ctx.restore();
  }

  function measure() {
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

    // Coordinates measured in the four original paintings. Both CSS backgrounds
    // sit on the bottom of .coast, including the masked section of the portrait.
    const mobile = portraitCoast.matches;
    const bounds = coast.getBoundingClientRect();
    const ray = document.querySelector('.rays').getBoundingClientRect();
    const px = bounds.width / (mobile ? 1024 : 1983);
    const point = (dx, dy, r) => ({
      x: bounds.left + dx * px, y: bounds.bottom - dy * px, r: r * px
    });
    const anchor = mobile
      ? point(night ? 510 : 522, 171, 2.14)
      : point(1400, 118, 2);
    const path = route.querySelector('.path').getBoundingClientRect();
    const button = document.querySelector('.intro .plane').getBoundingClientRect();
    const lift = parseFloat(getComputedStyle(document.querySelector('.intro .actions')).translate.split(' ')[1]) || 0;
    home = {
      ...anchor,
      launch: {x: path.left + path.width * .694, y: path.top + 22},
      dock: {x: button.left + button.width / 2, y: button.top + button.height / 2 - lift},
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
      plate.src = 'assets/' + key + '.webp';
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

  // Hand the slider thumb to the actual project link, along the bottom of the picture.
  function dockPlane(t) {
    const u = dragging ? 0 : smooth(3.47, 4.91, t);
    const {launch, dock} = home;
    route.classList.toggle('airborne', u > 0);
    route.style.setProperty('--distance', (u ? 69.4 : t * 20) + '%');
    route.style.setProperty('--track', dragging ? 1 : 1 - smooth(3.22, 3.5, t));
    if (!u) {
      plane.style.removeProperty('transform');
      return;
    }
    // In portrait the route starts below the cat. Sweep out to the sea
    // before climbing towards the button, leaving the face unobstructed.
    const bend = portraitCoast.matches
      ? {x: -.17 * width, y: mix(launch.y, dock.y, .36)}
      : {x: dock.x - Math.min(140, dock.x * .76), y: launch.y - height * .055};
    const point = curve(launch, bend, dock, u);
    const heading = -126 * smooth(0, .11, u) + 134 * smooth(.55, 1, u);
    const size = 1 + .37 * Math.sin(u * Math.PI) - .37 * u;
    plane.style.transform = `translate(${point.x - launch.x}px, ${point.y - launch.y}px) rotate(${heading}deg) scale(${size})`;
    ctx.save();
    for (let i = 1; i <= 18; i++) {
      const progress = u - i * .018;
      if (progress <= 0) break;
      const p = curve(launch, bend, dock, progress);
      ctx.globalAlpha = (1 - i / 19) * (1 - smooth(.82, 1, u));
      oval(p.x, p.y, 2.2, 2.2, night ? '#fff2bb' : '#ed6a26');
    }
    ctx.restore();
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
    const unit = mix(scale * (1 + .045 * smooth(1.97, 3.05, t)), home.r, push);
    const left = mix(mix(start - 3 * stride * scale, width * .46, follow), home.x, push);
    const bottom = mix(height / 2 + scale * (12 - 1.5 * rise + follow * (75 - wide * 30)), home.y, push);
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
      const catX = left + (3 - step) * stride * unit;
      const catY = bottom + ((3 - step) * rise - lift) * unit;
      ctx.save();
      ctx.translate(catX, catY);
      ctx.scale(unit, unit);
      kitten(pose, t, {x: (bug.x - catX) / unit, y: (bug.y - catY) / unit}, lift);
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
    dockPlane(t);
    if (night) firefly(t, bug);
    else butterfly(t, bug);
    page.style.setProperty('--sky-in', smooth(3.18, 3.85, t));
    page.style.setProperty('--title-in', smooth(3.62, 4.25, t));
    page.style.setProperty('--page-in', smooth(4.16, 4.92, t));
    page.style.setProperty('--line-in', bug.pen && mix(.017, .975, bug.pen) + .025 * bug.hop);
    page.style.setProperty('--rays-in', smooth(4.77, 4.98, t));
    stage.style.setProperty('--control-opacity', dragging ? 1 : 1 - smooth(3.7, 4.16, t));
    if (!dragging) slider.value = Math.round(t * 200);
    page.dataset.opening = t > 4.16 && !dragging ? 'exiting' : 'playing';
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

  // Seconds on the drawing timeline. The paper plane and the score share it,
  // so seeking doesn't leave queued notes or a second animation running.
  const beats = [
    [0, [50, 57, 66]], [.54, [69]], [.98, [54, 74], .16], [1.14, [76]],
    [1.49, [55, 79], .18], [1.80, [76]], [2.06, [69, 74, 76], .58],
    [2.64, [50, 57, 66, 81], .25], [3.19, [67, 74, 79], .86],
    [3.76, [66]], [4.31, [62, 69, 74], .44], [4.78, [81, 86]]
  ];
  const speed = 1200; // milliseconds per drawing second
  let frame, started, lastFrame, controls, resized, dragging, time;
  function cue(t) {
    const beat = beats.findLast(([at]) => at <= t);
    if (beat && (time < beat[0] || t < time && beat !== beats.findLast(([at]) => at <= time))) {
      if (dragging) score.play(beat[1].slice(-1));
      else score.play(beat[1], .072, beat[2]);
    }
    time = t;
  }

  function finish() {
    controls?.abort();
    cancelAnimationFrame(frame);
    delete page.dataset.opening;
    stage.style.removeProperty('--control-opacity');
    route.classList.remove('airborne');
    plane.style.removeProperty('transform');
    for (const key of ['title', 'page', 'line', 'rays', 'sky']) page.style.removeProperty('--' + key + '-in');
    canvas.width = canvas.height = 0;
    press?.remove();
    press = plateKey = undefined;
    controls = started = lastFrame = undefined;
    dragging = false;
  }

  function animate(now) {
    try {
      if (resized) {
        grain ??= paperGrain();
        measure();
        resized = false;
      }
      started ??= now;
      let t = dragging ? slider.valueAsNumber / 200 : Math.max(0, (now - started) / speed);
      // A cold first paint can take longer than the entire paw flick. Absorb
      // that stall, then recover gradually, keeping the score on the same beat.
      if (!dragging && lastFrame !== undefined) {
        const advance = (now - lastFrame) / speed;
        const limit = time < 3.94 ? .05 : Infinity;
        const paced = time + Math.min(advance * 1.12, limit);
        // Bound the delay on persistently slow devices to one swat (384 ms).
        t = Math.max(t - .32, Math.min(t, paced));
      }
      lastFrame = now;
      if (!dragging && t >= 5) return finish();
      cue(t);
      draw(t);
      frame = requestAnimationFrame(animate);
    } catch (error) {
      finish();
      throw error;
    }
  }

  function play() {
    if (controls) return;
    if (scrollY > 1) window.scrollTo({ top: 0, behavior: 'instant' });
    page.dataset.opening = 'playing';
    time = -1;
    slider.value = 0;
    night = page.hasAttribute('data-night');
    ink = night ? '#090f20' : '#222127';
    paper = getComputedStyle(stage).getPropertyValue('--sheet').trim();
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
        finish();
      }
    }, options);
    document.addEventListener('focusin', event => {
      if (!stage.contains(event.target)) finish();
    }, options);
    slider.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragging = true;
      slider.setPointerCapture(event.pointerId);
    }, options);
    const resume = () => {
      dragging = false;
      lastFrame = undefined;
      started = performance.now() - slider.valueAsNumber * speed / 200;
    };
    slider.addEventListener('lostpointercapture', resume, options);
    slider.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const stops = [0, ...jumps.map(jump => jump.end), 3.62, 4.32, 5];
      const now = slider.valueAsNumber / 200;
      const next = event.key === 'ArrowRight'
        ? stops.find(at => at > now + .04) ?? 5
        : stops.findLast(at => at < now - .2) ?? 0;
      slider.value = Math.round(next * 200);
      resume();
    }, options);
    slider.addEventListener('input', () => {
      if (!dragging) resume();
    }, options);
    window.addEventListener('blur', () => { if (dragging) resume(); }, options);
    reduced.addEventListener('change', finish, options);
    skip.addEventListener('click', finish, options);
    try { sessionStorage.setItem('wildcat-intro', 'v4'); } catch { /* Private tab. */ }
    document.fonts.ready.then(requestMeasure);
    requestMeasure();
    // Start the clock on the first frame the browser can actually present.
    frame = requestAnimationFrame(animate);
  }

  if (!ctx) return finish();
  replay.hidden = false;
  replay.addEventListener('click', play);
  if (page.dataset.opening === 'pending') {
    if (scrollY > 1 || reduced.matches) finish();
    else play();
  }
})();
