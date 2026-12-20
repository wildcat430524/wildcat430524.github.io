// A little flipbook for the coast. All poses, camera motion and ink share one clock.
(() => {
  'use strict';
  const page = document.documentElement;
  const stage = document.querySelector('.opening');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const skip = stage.querySelector('button');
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
  let width, height, scale, stride, rise, wide, home, night, ink, paper, sea, grain;
  // The painting is printed under the kitten in three passes. See print() below.
  let press, pctx, plates, plateKey, printing;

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

  // Cubic interpolation between drawings. Feet stay planted on hold frames.
  function sample(frames, time) {
    const i = frames.findIndex(f => f[0] > time);
    if (i <= 0) return frames[i === 0 ? 0 : frames.length - 1].slice(1);
    const a = frames[i - 1], b = frames[i];
    const prev = frames[Math.max(0, i - 2)], next = frames[Math.min(i + 1, frames.length - 1)];
    const u = (time - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((v, index) => {
      const k = index + 1;
      if (v === b[k]) return v;
      const enter = (b[k] - prev[k]) * (1 - u);
      const exit = (next[k] - a[k]) * u;
      return mix(v, b[k], smooth(0, 1, u)) + .5 * u * (1 - u) * (enter - exit);
    });
  }

  // Each leap has its own drawings on the same clock. Positions are relative
  // to the point between the paws, carried along the ballistic path below.
  //       face x y tilt    shoulder   hip       near fore / hind    far fore / hind    scarf
  const drawings = [
    [0,    -31,-100,-10,  -21,-53, 33,-34,   -37,  0,  35,  0,  -19,  0,  17,  0,   3],
    [.13,  -38,-111,  8,  -22,-62, 34,-36,   -38, -3,  35,  0,  -19,  0,  17,  0,  -4],
    [.22,  -32,-115, 18,  -25,-67, 33,-41,   -65,-22,  35,  0,  -19,  0,  17,  0,  -8],
    [.29,  -43,-107, 12,  -30,-64, 34,-44,  -111,-62,  35,  0,  -19,  0,  17,  0, -15],
    [.37,  -49,-100,  3,  -30,-58, 32,-46,   -76,-26,  35,  0,  -19,  0,  17,  0, -12],
    [.48,  -54, -63,  8,  -32,-29, 26,-36,   -52,  0,  35,  0,  -19,  0,  17,  0, -18],
    // Quick spring. The hind feet are the last points to leave the ground.
    [.56,  -62,-106, 25,  -34,-65, 26,-32,   -67,-20,  35,  0,  -36,-13,  17,  0,  -6],
    [.63,  -71,-123, 24,  -43,-84, 24,-43,   -67,-39,  69, 12,  -47,-35,  42,  5,   9],
    [.72,  -72,-110, 13,  -39,-68, 40,-50,  -119,-36,  91,  4,  -81,-17,  56, -2,   1],
    [.82,  -70, -86, -8,  -33,-51, 32,-68,   -99,-15,  44, -9,  -65,  4,  12,-22, -18],
    [.92,  -57, -70,-16,  -26,-45, 27,-75,   -67,  6,  20,-18,  -32, -5,   6,-26, -29],
    [.98,  -51, -75, -9,  -25,-48, 34,-67,   -45,  0,  28,-14,  -24, -6,   7,-24, -26],
    [1.04, -55, -60,  4,  -32,-25, 20,-34,   -45,  0,  28,  0,  -25,  0,  10, -3, -16],
    [1.08, -51, -74, 12,  -28,-36, 19,-28,   -45,  0,  28,  0,  -25,  0,  11,  0, -12],
    // Gather all four feet under the belly on the second, rounder hop.
    [1.12, -53,-107, 16,  -29,-64, 23,-38,   -51,-18,  28,  0,  -39,-13,  11,  0,   4],
    [1.19, -48,-123,  6,  -26,-72, 25,-52,   -39,-28,  58,  7,  -70,-36,  25, -4,  12],
    [1.28, -45,-109, -6,  -18,-59, 23,-69,   -43,-19,  25,-18,  -68,-23,   3,-29,  -2],
    [1.37, -55, -89,-14,  -24,-49, 19,-78,   -54,-13,  13,-21,  -86, -7,  30,-32, -17],
    [1.49, -51, -79,-10,  -23,-49, 32,-66,   -33, -6,  34,-21,  -58,  0,  10,-11, -26],
    [1.56, -52, -64,  3,  -25,-30, 24,-35,   -33,  0,  34, -2,  -58,  0,  12,  0, -19],
    // The butterfly doubles back. Look up, sink down and wiggle before pouncing.
    [1.67, -38,-106, 16,  -20,-59, 31,-38,   -33,  0,  34,  0,  -58,  0,  12,  0,  -2],
    [1.76, -44, -98,  3,  -26,-51, 30,-42,   -33,  0,  34,  0,  -58,  0,  12,  0,  -7],
    [1.83, -55, -72, -2,  -31,-33, 39,-53,   -43,  0,  34,  0,  -58,  0,  12,  0, -17],
    [1.89, -55, -67,  5,  -32,-29, 26,-47,   -43,  0,  34,  0,  -58,  0,  12,  0, -14],
    [1.95, -54, -66, 12,  -32,-28, 36,-49,   -43,  0,  34,  0,  -58,  0,  12,  0, -13],
    [2.00, -57, -76, 22,  -33,-42, 24,-27,   -48, -3,  34,  0,  -58,  0,  12,  0,  -8],
    // A diagonal take-off, one paw reaching for the butterfly, then a nose dive.
    [2.05, -62,-121, 29,  -32,-77, 24,-39,   -61,-34,  34,  0,  -73,-23,  17, -4,   6],
    [2.14, -65,-127, 24,  -44,-86, 31,-44,  -108,-50,  75, 19,  -65,-23,  46, 11,  10],
    [2.23, -61,-111, 14,  -41,-63, 44,-48,  -140,-47, 103,  5,  -91,-15,  71, 13,   0],
    [2.30, -60,-106, 13,  -42,-55, 47,-55,  -148,-77,  94,  1,  -90,-10,  53, -2,  -9],
    [2.39, -69, -85, -3,  -35,-49, 37,-69,  -122,-28,  51,-11,  -75,-10,  18,-21, -16],
    [2.52, -62, -69,-18,  -25,-44, 25,-83,   -82, 11,  22,-24,  -49, -2,   2,-32, -34],
    [2.64, -50, -82,-11,  -22,-53, 34,-75,   -47,  0,  31,-26,  -24, -9,  18,-17, -30],
    [2.71, -54, -60, -2,  -30,-27, 29,-42,   -47,  0,  20, -7,  -26,  0,  11,  0, -21],
    [2.77, -52, -68,  6,  -28,-32, 22,-28,   -47,  0,  25,  0,  -26,  0,  11,  0, -12],
    [2.93, -38,-106, 18,  -21,-58, 35,-37,   -47,  0,  25,  0,  -26,  0,  11,  0,   4],
    [3.10, -25,-125, -8,   -9,-74, 43,-32,   -47,  0,  25,  0,  -26,  0,  11,  0, -10],
    [3.23, -26,-121,  5,   -4,-75, 48,-33,   -48,-15,  28, -3,  -62,-13,  10, -3, -15],
    // Back to work: turn away from the butterfly, hunch over the keyboard and end in
    // the pose of the painted cat, so the print below lands on the same outline.
    [3.36, -33,-134,-10,   -5,-88, 53,-33,   -46,-17,  32, -2,  -68,-21,  14, -2, -15],
    [3.50, -31,-132,-26,   -6,-96, 55,-32,   -44,-14,  34,  0,  -71,-18,  16,  0, -16],
    [3.62, -28,-136,-23,   -5,-95, 55,-32,   -43,-12,  52, -2,  -70,-14,  62, -4, -15],
  ];
  const jumps = [
    {start: .56, end: .98, height: 74},
    {start: 1.12, end: 1.49, height: 93},
    {start: 2.05, end: 2.64, height: 113}
  ];
  function motion(t) {
    let step = 0, lift = 0;
    for (const jump of jumps) {
      const u = clamp((t - jump.start) / (jump.end - jump.start));
      step += u;
      lift += jump.height * 4 * u * (1 - u);
    }
    return {step, lift, pose: sample(drawings, t)};
  }

  // Five tangents, root to tip. The change of direction travels down the tail
  // several frames after the hips reverse, without stretching the silhouette.
  const swishes = [
    [0,     5,-26,-79,-102,-153], [.21,  1,-19,-72,-94,-129],
    [.46, -21,-68,-86, -77, -22], [.57,-22,-70,-92,-85,-49],
    [.72,  10,  8,-12, -31, -58], [.84, -4,  6, 19,  8,-15],
    [.99, -30,-47,-57, -34,   5], [1.09,-19,-72,-96,-77,-24],
    [1.23, 15, -5,-33, -68, -86], [1.37, 16, 20, 10,-21,-36],
    [1.54,-24,-51,-69, -45,  -2], [1.71,  2,-46,-91,-89,-58],
    [1.86,-11,-42,-80,-121,-160], [1.98,-19,-70,-87,-92,-113],
    [2.13,  4,-26,-71, -83, -44], [2.27, 13, 10, -9,-33,-19],
    [2.42,-10,-14,  2,  22,  21], [2.59,-40,-58,-54,-15, 12],
    [2.74,-17,-66,-91, -92, -38], [2.93,  7,-21,-75,-111,-145],
    [3.14,  4,-26,-78, -82, -47], [3.38,-12,-50,-74,-76,-20],
    // Rise behind the hip and hook at the tip, like the tail in the painting.
    [3.62,-14,-55,-78, -78,  -5]
  ];
  function tail(x, y, t, sit) {
    const angles = sample(swishes, t);
    let px = x + 19 + 5 * sit, py = y + 26 * sit;
    let path = `M${px} ${py}`;
    for (const angle of angles) {
      const nx = px + (30 + 5 * sit) * Math.cos(rad * angle);
      const ny = py + (30 + 5 * sit) * Math.sin(rad * angle);
      path += `Q${px} ${py} ${(px + nx) / 2} ${(py + ny) / 2}`;
      px = nx;
      py = ny;
    }
    path += `L${px} ${py}`;
    const weight = mix(18, 22, sit);
    if (night) line(path, '#a6dffc', weight + 3);
    line(path, ink, weight);
  }

  function leg(x, y, px, py, rear, far, sit) {
    const color = far ? (night ? '#182a46' : '#37373e') : ink;
    const dx = px - x;
    const fold = 1 - smooth(22, 87, Math.hypot(dx, py - y));
    const kneeX = x + .46 * dx + (rear ? -21 : 14) * fold;
    const reach = rear || far ? 0 : smooth(85, 139, -px) * smooth(12, 67, -py);
    const kneeY = mix(y, py, .49) - 3 + reach * 47;
    const heel = px + (rear ? 18 : 7) * fold;
    const paw = `M${x} ${y}Q${kneeX} ${kneeY} ${heel} ${py - 14}L${px} ${py - 10}`;
    if (night) {
      line(paw, '#99cbed', 24);
      oval(px, py - 9, 14.3, 10.8, '#99cbed', -.17);
    }
    line(paw, color, 21);
    // The upper part of a bent hind leg follows the first half of that same curve.
    if (rear) {
      line(`M${x} ${y} Q${(x + kneeX) / 2} ${(y + kneeY) / 2}
        ${(x + 2 * kneeX + heel) / 4} ${(y + 2 * kneeY + py - 14) / 4}`, color, 28);
    }
    oval(px, py - 9, 13, 9.5, color, -.17);
    if (reach > 0) {
      ctx.save();
      ctx.globalAlpha = reach;
      line(`M${px - 12} ${py - 10}l4 -1m-2 -5 3 2`, '#fffaec', 1.5);
      ctx.restore();
    }
    if (!far && !rear && sit > 0) {
      line(`M${px - 7} ${py - 1} q-2 -5 4 -8`, `rgba(255,246,224,${sit * .75})`, 1);
    }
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
    const ripple = Math.sin(t * 12 - .7) * (1 - sit);
    const tip = Math.sin(t * 12 - 2.2) * (1 - sit);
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

  function face(x, y, tilt, wind, t, sit, target) {
    const turn = smooth(.02, .24, t) - .69 * pulse(t, 1.28, .19) - .97 * pulse(t, 3.1, .23);
    const wink = Math.max(...[1.04, 1.56, 2.73, 3.25].map(at => 1 - smooth(.023, .061, Math.abs(t - at))));
    const bounce = pulse(t, 1.04, .09) + pulse(t, 1.56, .084) + pulse(t, 2.72, .107);
    const flick = pulse(t, .18, .07) + pulse(t, 1.82, .07) + pulse(t, 3.06, .12);
    const rush = pulse(t, .69, .18) + pulse(t, 1.21, .14) + pulse(t, 2.18, .23);
    const r = tilt * rad;
    const sx = mix(1, .88, sit) + .082 * bounce - .035 * rush;
    const sy = 1 - .12 * bounce + .025 * rush;
    const cream = night ? '#fff2c8' : '#fffaec';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.scale(sx, sy);
    const ear1 = mix(-43 + 12 * rush - 8 * bounce, -40, sit);
    const ear2 = mix(35 + 16 * rush + 11 * bounce + 15 * flick, 6, sit);
    const top = mix(-64 + 8 * rush + 6 * bounce, -73, sit);
    const far = top + 11 * flick + 5 * rush;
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
    const gaze = Math.atan2(target.y - y, target.x - x) - r;
    const watch = (1 - smooth(3.05, 3.33, t)) * turn;
    const dilate = 1 + .20 * pulse(t, .25, .14) + .18 * pulse(t, 1.85, .16);
    function eye(cx, cy, rx, ry) {
      const dx = mix(Math.cos(gaze) * rx * .39 * watch, -3, sit);
      const dy = mix(Math.sin(gaze) * ry * .31 * watch, 3, sit);
      ctx.save();
      ctx.translate(cx, cy);
      const open = 1 - .98 * wink;
      if (open > .53) {
        ctx.scale(1, open);
        oval(0, 0, rx, ry, cream, -.08);
        oval(dx, dy, rx * .56 * dilate, ry * .69 * dilate, ink);
        oval(dx + rx * .22, dy - ry * .31, 1.8 * (1 - sit), 1.8 * (1 - sit), cream);
      } else line(`M${-rx * .7} 0 q${rx * .7} -5 ${rx * 1.4} 0`, cream, 2.6);
      ctx.restore();
    }
    // Wide eyes again once it looks at the screen, as in the painting.
    const focus = smooth(3.3, 3.58, t);
    eye(mix(-24 - 10 * turn, -46, sit), -1 - 6 * sit + focus,
      mix(mix(13 - 2.5 * turn, 4, sit), 6, focus), mix(mix(16, 8, sit), 12, focus));
    eye(mix(16 - 13 * turn, -23, sit), -sit - 7 * focus,
      mix(mix(14, 8.5, sit), 12, focus), mix(mix(17, 10, sit), 14, focus));
    const nose = mix(-5 - 12 * turn, -46, sit);
    fill(`M${nose - 3.5} 12 q3 -2 7 0 q-3 6 -4 4Z`, cream);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(0, -sit * 7);
      line('M43 11 l18 -3 M43 17 l16 4', night ? cream : ink, 2.3 * (1 - .95 * sit));
      ctx.restore();
    }
    ctx.restore();
    scarf(x + knot * sx * Math.cos(r) - 38 * sy * Math.sin(r), y + knot * sx * Math.sin(r) + 38 * sy * Math.cos(r), wind, t, sit);
  }

  function kitten(pose, t, target) {
    const [x, y, angle, sx, sy, hx, hy, fx, fy, bx, by, f2x, f2y, b2x, b2y, wind] = pose;
    const sit = smooth(2.88, 3.57, t);
    tail(hx, hy, t, sit);
    leg(hx, hy, b2x, b2y, true, true, sit);
    leg(sx - 8, sy, f2x, f2y, false, true, sit);
    body(sx, sy, hx, hy, sit, smooth(3.4, 3.62, t));
    leg(hx, hy, bx, by, true, false, sit);
    leg(sx, sy, fx, fy, false, false, sit);
    face(x, y, angle, wind, t, sit, target);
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
  function stone(water) {
    const x0 = -stride / 2 - depth / 2 - 35;
    const w = stride * 4;
    const edge = night ? '#86aace' : '#fffef3';
    const bevel = night ? '#3d6794' : '#fff8db';
    ctx.save();
    ctx.translate(x0, lip);
    const h = water - lip;
    const wall = new Path2D(`M0 0h${stride}${`v${rise}h${stride}`.repeat(3)}V${h}H0Z`);
    ctx.save();
    ctx.clip(wall);
    ctx.fillStyle = wash(0, h, night ? '#154175' : '#9cd7f1', night ? '#3570ac' : '#e2f5f3');
    ctx.fillRect(0, 0, w, h);
    // Broad, broken reflections at the waterline.
    ctx.globalAlpha *= .51;
    fill(`M0 ${h - 18} Q120 ${h - 44} 286 ${h - 28}T${w} ${h - 40}V${h}H0Z`, night ? '#124881' : '#82d1e8');
    ctx.globalAlpha *= .51;
    fill('M-10 46L105 3H159L-10 71Z M8 73L150 13H165Z M156 162L358 81H400Z M199 155L408 80H425Z', edge);
    for (let i = 0; i < 21; i++) {
      const x = (i * .618 % 1) * w;
      const y = h - (i * 53 % 70) - Math.sin(tau * i * .45) * 7;
      fill(`M${x} ${y}q22 -7 ${20 + (i * 13) % 61} -4l-15 1Z`, night ? '#93ecff' : '#41b4df');
    }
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

  function tide(t, y) {
    ctx.save();
    ctx.translate(0, y);
    const l = -stride * .5 - 113, w = 4 * stride + 168;
    ctx.translate(l, 0);
    const blue = night ? '#1660a1' : '#0c95d2';
    const gleam = night ? '#ffdc79' : '#fffdf2';
    fill(`M0 2 Q${w * .32} -9 ${w} -4 Q${w - 123} 6 ${w - 144} 4L${w - 96} 8
      Q${w * .59} 10 ${w * .36} 26 L${w * .41} 18 Q137 25 75 14L151 9Z`,
      wash(-6, 32, blue, night ? '#10457e' : '#70dcdf'));
    for (let j = 0; j < 46; j++) {
      const x = (j * .382 % 1) * (w - 64);
      const phase = 4 * t + j * 2.3;
      const dy = (j * 17 % 43) - 7 + 1.5 * Math.sin(phase);
      const len = (18 + j * 11 % 60) * (.74 + .26 * Math.cos(phase));
      fill(`M${x} ${dy}l${len} -2 -12 2Z`, dy < 10 ? gleam : blue);
    }
    ctx.restore();
  }

  function staircase(t, step, lift) {
    const fade = smooth(2.7, 3.55, t);
    if (fade === 1) return;
    const water = rise * 3 + 70;
    ctx.save();
    ctx.globalAlpha = 1 - fade;
    stone(water);
    tide(t, water);
    ctx.save();
    ctx.translate(-stride * .5 - 18, 9);
    daisies(t);
    ctx.restore();
    ctx.save();
    ctx.translate(2.5 * stride + 14, 3 * rise - 8);
    ctx.scale(.67,.67);
    daisies(t + .5);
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
  }

  function sunlight(x, y, radius, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius / 70, radius / 70);
    const sun = ctx.createLinearGradient(0, -60, 30, 70);
    sun.addColorStop(0, night ? '#fff4c5' : '#ffdc42');
    sun.addColorStop(1, night ? '#ffd177' : '#ffb406');
    if (night) {
      const light = ctx.createRadialGradient(0, 0, 69, 0, 0, 119);
      light.addColorStop(0, '#ffe3a641');
      light.addColorStop(1, '#ffe3a600');
      oval(0, 0, 119, 119, light);
    }
    oval(0, 0, 70, 70, sun);
    ctx.rotate(-.24);
    ctx.translate(8 * Math.sin(t), 11);
    fill('M-133 4 Q-92 -3 -41 -2 L-57 1 Q-15 -1 -8 -5 L-12 -2 Q12 -6 47 -6 L32 -4 L117 -6 Q68 -4 34 1 L47 2 Q-4 2 -46 8 L-34 4Z', paper);
    fill('M-51 11 Q6 3 77 3 Q-21 8 -51 11', paper);
    ctx.globalAlpha *= .6;
    fill('M-142 4 Q-126 -3 -85 -5 Q-124 0 -142 4 M91 -5 l48 -3 -53 5Z', sea);
    ctx.restore();
  }

  function gulls(x, y, s, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    for (const [x0, y0, size] of [[0, 0, 1], [54, -27, .69], [74, 6, .42]]) {
      ctx.save();
      ctx.translate(x0 + 22 * t, y0 + Math.sin(t * 3 + size * 4) * 3);
      ctx.scale(size, size);
      ctx.rotate(-.24);
      const tip = -6 + Math.sin(t * 5 + size * 12) * 6;
      fill(`M-22 ${tip} Q-11 -9 0 -1 Q12 -10 22 ${tip} Q12 -6 0 3 Q-10 -5 -22 ${tip}`, night ? '#ffe8af' : '#263d56');
      ctx.restore();
    }
    ctx.restore();
  }

  // Quadratic Bézier for the swoops between landmarks.
  const curve = (a, c, b, u) => ({
    x: (1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * c.x + u * u * b.x,
    y: (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * c.y + u * u * b.y
  });

  function butterflyPosition(t, left, bottom, unit) {
    const [ahead, up] = sample([
      [0, .75, 103], [.18, .54, 84], [.28, .6, 61], [.43, .84, 104],
      [.66, 1.14, 161], [.94, 1.61, 117], [1.20, 1.95, 142],
      [1.44, 2.64, 104], [1.65, 2.61, 96], [1.85, 2.58, 86],
      [2.05, 2.81, 136], [2.24, 3.04, 155], [2.30, 3.16, 156],
      [2.42, 3.46, 214], [2.68, 3.61, 143], [2.85, 3.6, 122],
      [3.09, 3.65, 178], [3.57, 3.66, 184], [4.26, 3.78, 160]
    ], t);
    const arc = (1 - wide) * smooth(2.58, 3.06, t) * (1 - smooth(3.06, 3.65, t));
    const hover = {
      x: left + (3 - ahead) * stride * unit + arc * 117 * scale,
      y: bottom + ((3 - ahead) * rise - up) * unit + arc * 32 * scale
    };
    // As the last plate lands it leaves the kitten, touches down at the start of
    // the underline, draws it like a pen and hops up to become the rays.
    const [start, end] = home.pen;
    const fly = smooth(3.88, 4.14, t);
    const pen = smooth(4.14, 4.38, t);
    const hop = smooth(4.38, 4.5, t);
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
      const lift = .3 * Math.hypot(start.x - hover.x, start.y - hover.y);
      point = curve(hover, {x: (hover.x + start.x) / 2, y: Math.min(hover.y, start.y) - lift}, start, fly);
    }
    return {...point, pen, hop, lean: smooth(4.08, 4.16, t) * (1 - hop)};
  }

  function butterfly(t, position) {
    const size = 1 - smooth(4.44, 4.58, t);
    if (!size) return;
    ctx.save();
    ctx.translate(position.x, position.y);
    const s = size * scale * (1 + .2 * Math.sin(t * 11));
    // Lean into the stroke while writing, then settle at the angle of the rays.
    ctx.rotate(-.53 + Math.sin(t * 8) * .35 + position.lean * .5 + position.hop * 1.3);
    ctx.scale(s, s);
    ctx.scale(.68 + .31 * Math.sin(t * 35), 1);
    fill('M0 0 C-15 -28 -26 -7 -6 -2 C-20 1 -10 13 0 0Z', '#ff9814');
    fill('M0 0 C-2 -30 21 -19 6 -4 C22 -9 14 11 0 0Z', night ? '#ffea87' : '#ffbf10');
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
    home = {
      ...anchor,
      sun: mobile ? point(187, 632, 80) : point(1101, 550, 83),
      rayX: ray.left + ray.width / 2,
      rayY: ray.top + ray.height / 2,
      pen: underline()
    };
    if (press) {
      const density = Math.min(devicePixelRatio, 2, 2400 / Math.max(bounds.width, bounds.height));
      const w = Math.round(bounds.width * density), h = Math.round(bounds.height * density);
      if (press.width !== w) press.width = w;
      if (press.height !== h) press.height = h;
    }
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

  // Colour separations of the painting the hero is about to show: yellow, magenta
  // and cyan ink by day, blue, green and red light at night. Blend modes keep
  // this on the GPU and never read pixels back, so it also works from file://.
  function prepare() {
    const key = (night ? 'night' : 'day') + (portraitCoast.matches ? '-mobile' : '');
    if (key === plateKey) return;
    plateKey = key;
    plates = null;
    // Rotated mid-print: show the page's own painting rather than stale plates.
    if (printing) {
      printing = false;
      press.width = 0;
    }
    const image = new Image();
    image.src = 'assets/' + key + '.webp';
    image.decode().then(() => {
      if (plateKey !== key) return;
      plates = (night ? ['#00f', '#0f0', '#f00'] : ['#ff0', '#f0f', '#0ff']).map(color => {
        const plate = document.createElement('canvas');
        plate.width = image.naturalWidth;
        plate.height = image.naturalHeight;
        const brush = plate.getContext('2d');
        brush.drawImage(image, 0, 0);
        brush.globalCompositeOperation = night ? 'darken' : 'lighten';
        brush.fillStyle = color;
        brush.fillRect(0, 0, plate.width, plate.height);
        return plate;
      });
    }, () => { /* No plates: the paper simply lifts off the painting. */ });
  }

  // Each separation drops onto the paper a little out of register and settles.
  // Multiplied together (added, at night) they are exactly the painting, so the
  // page's own background can take over without a seam.
  const passes = [3.44, 3.63, 3.82];
  const drift = [[-.014, -.01, .006], [.012, .008, -.005], [-.007, .011, .004]];
  function print(t) {
    if (!plates || !press.width) return;
    const w = press.width, h = press.height;
    // Downscaled as smoothly as the page's own background, which this canvas
    // finally fades into: the two are the same painting, so there is no seam.
    pctx.imageSmoothingQuality = 'high';
    press.style.opacity = 1 - smooth(4.45, 4.68, t);
    pctx.globalCompositeOperation = 'source-over';
    pctx.globalAlpha = 1;
    // Day ink goes onto cream paper, which dries to the painting's own white.
    const dry = smooth(3.98, 4.12, t);
    pctx.fillStyle = night ? '#000'
      : `rgb(${mix(251, 255, dry)}, ${mix(245, 255, dry)}, ${mix(234, 255, dry)})`;
    pctx.fillRect(0, 0, w, h);
    pctx.globalCompositeOperation = night ? 'lighter' : 'multiply';
    // Placed like the CSS background: stretched on wide screens, full width and
    // anchored to the bottom in portrait.
    const sheet = portraitCoast.matches ? w * plates[0].height / plates[0].width : h;
    for (const [i, plate] of plates.entries()) {
      const u = clamp((t - passes[i]) / .22);
      if (!u) continue;
      // What is left of the offset after a small overshoot.
      const x = u - 1;
      const rest = -(2 * x * x * x + x * x) * (night ? .5 : 1);
      const [dx, dy, turn] = drift[i];
      pctx.globalAlpha = smooth(0, .3, u);
      pctx.save();
      pctx.translate(w / 2 + dx * w * rest, h - sheet / 2 + dy * w * rest);
      pctx.rotate(turn * rest);
      pctx.scale(1 + .015 * rest, 1 + .015 * rest);
      pctx.drawImage(plate, -w / 2, -sheet / 2, w, sheet);
      pctx.restore();
    }
    pctx.globalAlpha = 1;
    pctx.globalCompositeOperation = 'source-over';
  }

  function draw(t) {
    const {step, lift, pose} = motion(t);
    // Arrive on the painted cat before the first plate lands.
    const push = smooth(2.68, 3.45, t);
    const [phone, desktop] = sample([[0,0,0],[.43,0,0],[.60,.03,.01],[.98,.245,.13],[1.12,.317,.21],
      [1.49,.55,.42],[1.68,.6,.463],[1.98,.65,.50],[2.25,.776,.624],[2.66,.94,.803],[3.14,1,1]], t);
    const follow = mix(phone, desktop, wide);
    const start = Math.min(width / 2 + 1.5 * stride * scale, width - 212 * scale);
    const unit = mix(scale * (1 + .10 * smooth(1.97, 3.05, t)), home.r, push);
    const left = mix(mix(start - 3 * stride * scale, width * .46, follow), home.x, push);
    const bottom = mix(height / 2 + scale * (52 - 1.5 * rise + follow * (75 - wide * 30)), home.y, push);

    // Print only if the plates were ready before the paper starts to lift.
    if (printing === undefined && t >= 3.3) printing = Boolean(plates);
    const veil = smooth(3.3, 3.46, t);
    ctx.clearRect(0, 0, width, height);
    if (veil < 1) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
      sunlight(mix(width * .184, home.sun.x, push), mix(height * (.167 + .074 * wide), home.sun.y, push),
        mix(52 * scale, home.sun.r, push), t);
      ctx.globalAlpha = 1 - smooth(1.82, 2.24, t);
      gulls(width * (.48 + .14 * wide), height * .163, scale, t);
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(left, bottom);
      ctx.scale(unit, unit);
      staircase(t, step, lift);
      ctx.restore();
      // Lift the paper off the press underneath. The kitten stays in ink.
      if (printing) erase(veil);
    }

    const bug = butterflyPosition(t, left, bottom, unit);
    // Once the last plate has landed, the printed cat takes over from the drawing.
    const vanish = printing ? smooth(3.92, 4.02, t) : veil;
    if (vanish < 1) {
      const catX = left + (3 - step) * stride * unit;
      const catY = bottom + ((3 - step) * rise - lift) * unit;
      ctx.save();
      ctx.translate(catX, catY);
      ctx.scale(unit, unit);
      kitten(pose, t, {x: (bug.x - catX) / unit, y: (bug.y - catY) / unit});
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
    // Fade the finished drawing as a single layer.
    // Fading individual strokes would expose the overlapping limbs.
    erase(vanish);
    if (printing) print(t);
    butterfly(t, bug);
    if (t > 3.25) {
      page.style.setProperty('--sky-in', printing ? smooth(3.8, 4.02, t) : veil);
      page.style.setProperty('--title-in', smooth(3.62, 4, t));
      page.style.setProperty('--page-in', smooth(4.05, 4.55, t));
      page.style.setProperty('--line-in', bug.pen && mix(.017, .975, bug.pen) + .025 * bug.hop);
      page.style.setProperty('--rays-in', smooth(4.46, 4.62, t));
      skip.style.opacity = 1 - smooth(3.9, 4.15, t);
      if (t > 4.02 && page.dataset.opening === 'playing') page.dataset.opening = 'exiting';
    }
  }

  function erase(amount) {
    if (amount <= 0) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = amount;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  let frame, started, controls, resized;
  function finish() {
    controls?.abort();
    cancelAnimationFrame(frame);
    delete page.dataset.opening;
    skip.style.removeProperty('opacity');
    for (const key of ['title', 'page', 'line', 'rays', 'sky']) page.style.removeProperty('--' + key + '-in');
    canvas.width = canvas.height = 0;
    press?.remove();
    press = pctx = plates = plateKey = printing = undefined;
    started = undefined;
  }

  function animate(now) {
    try {
      if (resized) {
        grain ??= paperGrain();
        measure();
        resized = false;
      }
      started ??= now;
      const t = (now - started) / 1000;
      if (t >= 4.7) return finish();
      draw(t);
      frame = requestAnimationFrame(animate);
    } catch (error) {
      finish();
      throw error;
    }
  }

  function play() {
    if (started !== undefined) return;
    if (scrollY > 1) window.scrollTo({ top: 0, behavior: 'instant' });
    page.dataset.opening = 'playing';
    night = page.hasAttribute('data-night');
    ink = night ? '#090f20' : '#222127';
    sea = night ? '#8ed5ff' : '#136fc5';
    paper = night ? '#102c50' : '#fbf5ea';
    press = document.createElement('canvas');
    press.className = 'press';
    coast.append(press);
    pctx = press.getContext('2d');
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
      if (['Escape', 'Tab', 'Enter', ' '].includes(event.key)) finish();
    }, options);
    reduced.addEventListener('change', finish, options);
    skip.addEventListener('click', finish, options);
    try { sessionStorage.setItem('wildcat-intro', 'v3'); } catch { /* Private tab. */ }
    document.fonts.ready.then(requestMeasure);
    requestMeasure();
    animate(performance.now());
  }

  if (!ctx) return finish();
  replay.hidden = false;
  replay.addEventListener('click', play);
  if (page.dataset.opening === 'pending') {
    if (scrollY > 1 || reduced.matches) finish();
    else play();
  }
})();
