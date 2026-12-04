import {
  COURSE_BUTTON, FLIGHT, FRAME, FUEL, LOG, MAP, REPLAY_BUTTON, SCAN, SCAN_BUTTON,
  SITE_CARD, SOL_LIMIT, STAR, STORM, SURVEY_BANNER_TICKS, solAt,
} from './config.js';
import { TRAITS, surveyYield } from './discoveries.js';
import { contains } from './input.js';
import { distance, siteAt, siteById, SITES, SURVEY_SITES } from './starmap.js';

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, Consolas, "Liberation Mono", monospace';
const SANS = 'system-ui, sans-serif';
const INK = {
  space: '#080b18', panel: '#101729', border: '#2f3d5b', line: '#232e46',
  white: '#edf3ff', muted: '#9eafcc', faint: '#6f84aa', cyan: '#7fe6ec',
  amber: '#ffc17c', violet: '#ccb8ff', green: '#c6f4a0', red: '#ff9888',
};
const LOG_ROW = 59;
const LOG_KINDS = {
  flight: ['FLIGHT', INK.muted], scan: ['SCAN', INK.cyan], discovery: ['DISCOVERY', INK.violet],
  refuel: ['REFUEL', INK.green], warning: ['WARNING', INK.amber],
};

function randomFrom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function box(ctx, x, y, width, height, fill, stroke, radius = 8) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function ellipse(ctx, x, y, rx, ry = rx, rotation = 0, start = 0, end = TAU) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, start, end);
}

function dot(ctx, x, y, radius, color) {
  ellipse(ctx, x, y, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function trace(ctx, points, close = false) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (close) ctx.closePath();
}

function line(ctx, points, color, width = 1) {
  trace(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function polygon(ctx, points, color) {
  trace(ctx, points, true);
  ctx.fillStyle = color;
  ctx.fill();
}

function glow(ctx, x, y, radius, center, middle = 'transparent') {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, radius);
  paint.addColorStop(0, center);
  paint.addColorStop(0.42, middle);
  paint.addColorStop(1, 'transparent');
  dot(ctx, x, y, radius, paint);
}

function font(ctx, { size = 14, face = MONO, weight = 500, tracking = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.letterSpacing = `${tracking}px`;
}

function text(ctx, value, x, y, options = {}) {
  font(ctx, options);
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = options.color ?? INK.white;
  ctx.fillText(value, x, y);
}

function wrap(ctx, value, width, options) {
  font(ctx, options);
  const lines = [];
  let row = '';
  for (const word of value.split(/\s+/)) {
    const next = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(next).width > width) {
      lines.push(row);
      row = word;
    } else row = next;
  }
  if (row) lines.push(row);
  return lines;
}

function diamond(ctx, x, y, radius, color, solid = false) {
  trace(ctx, [[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]], true);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 1;
  if (solid) ctx.fill();
  else ctx.stroke();
}

function drawSky(ctx, random) {
  const sky = ctx.createLinearGradient(MAP.x, MAP.y, MAP.x + MAP.width, MAP.y + MAP.height);
  sky.addColorStop(0, '#111936');
  sky.addColorStop(0.50, '#0a1129');
  sky.addColorStop(1, '#141530');
  ctx.fillStyle = sky;
  ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
  glow(ctx, 779, 220, 385, '#3b2b735e', '#25295f38');
  glow(ctx, 191, 557, 370, '#182f6463', '#202b5b28');
  glow(ctx, STAR.x, STAR.y, 287, '#72483627', '#81574119');

  // A diagonal band of dust and a fainter field of foreground stars.
  for (let i = 0; i < 72; i += 1) {
    const x = 32 + random() * 910;
    const y = 620 - x * 0.44 + (random() - 0.5) * 197;
    glow(ctx, x, y, 24 + random() * 69, '#7868bf0d', '#405a9e09');
  }
  for (let i = 0; i < 414; i += 1) {
    const x = MAP.x + random() * MAP.width;
    const y = MAP.y + random() * MAP.height;
    const brightness = random();
    dot(ctx, x, y, 0.35 + brightness ** 5 * 1.3, brightness > 0.85 ? '#c7ddffb0' : '#8badeb49');
    if (brightness > 0.985) {
      glow(ctx, x, y, 10, '#96beff55', '#637ad91a');
      line(ctx, [[x - 4, y], [x + 4, y]], '#b9d3ff78');
      line(ctx, [[x, y - 4], [x, y + 4]], '#b9d3ff78');
    }
  }

  ctx.strokeStyle = '#758dca17';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 68; x < 924; x += 64) {
    ctx.moveTo(x + 0.5, MAP.y);
    ctx.lineTo(x + 0.5, MAP.y + MAP.height);
  }
  for (let y = 163; y < 700; y += 64) {
    ctx.moveTo(MAP.x, y + 0.5);
    ctx.lineTo(MAP.x + MAP.width, y + 0.5);
  }
  ctx.stroke();

  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = '#8b99d445';
  for (const radius of [108, 181, 263, 377, 473]) {
    ellipse(ctx, STAR.x, STAR.y, radius, radius * 0.67, -0.18);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawStar(ctx, random) {
  const { x, y, radius: r } = STAR;
  glow(ctx, x, y, 149, '#ffac446e', '#d8774037');
  glow(ctx, x, y, 99, '#ffd291b3', '#ff995254');

  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 88; i += 1) {
    const angle = i * TAU / 88;
    const length = 1 + random() ** 2 * 23;
    const bend = (random() - 0.5) * 0.32;
    const near = r - 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * near, Math.sin(angle) * near);
    ctx.quadraticCurveTo(Math.cos(angle + bend * 0.3) * (r + length * 0.8),
      Math.sin(angle + bend * 0.3) * (r + length * 0.8),
      Math.cos(angle + bend) * (r + length), Math.sin(angle + bend) * (r + length));
    ctx.strokeStyle = i % 5 ? '#fea36437' : '#ffcc825d';
    ctx.lineWidth = i % 5 ? 1 : 1.6;
    ctx.stroke();
  }
  const surface = ctx.createRadialGradient(-18, -23, 3, 0, 0, r);
  surface.addColorStop(0, '#fff2b3');
  surface.addColorStop(0.47, '#f9bc6f');
  surface.addColorStop(0.82, '#ee9250');
  surface.addColorStop(1, '#db7647');
  dot(ctx, 0, 0, r, surface);
  ellipse(ctx, 0, 0, r - 0.5);
  ctx.strokeStyle = '#ffe2a5b0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ellipse(ctx, 0, 0, r - 1);
  ctx.clip();
  for (let i = 0; i < 540; i += 1) {
    const angle = random() * TAU;
    const depth = Math.sqrt(random()) * r;
    const u = Math.cos(angle) * depth;
    const v = Math.sin(angle) * depth;
    const curl = random() * 6;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.quadraticCurveTo(u + curl, v + curl * 0.6, u + curl * 1.7, v + 1);
    ctx.strokeStyle = i % 3 === 0 ? '#fff1ae50' : '#a63d3530';
    ctx.lineWidth = 0.55 + random() * 0.9;
    ctx.stroke();
  }
  ctx.restore();
}

function sphere(ctx, site, colors, details) {
  const r = site.radius;
  ctx.save();
  ctx.translate(site.x, site.y);
  ellipse(ctx, 0, 0, r);
  ctx.clip();
  const surface = ctx.createRadialGradient(-r * 0.38, -r * 0.46, 2, 0, 0, r * 1.13);
  colors.forEach((color, index) => surface.addColorStop(index / (colors.length - 1), color));
  ctx.fillStyle = surface;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  details(r);
  const shadow = ctx.createLinearGradient(-r, -r, r * 0.65, r * 0.84);
  shadow.addColorStop(0, 'transparent');
  shadow.addColorStop(0.46, 'transparent');
  shadow.addColorStop(1, '#080b1aad');
  ctx.fillStyle = shadow;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ellipse(ctx, 0, 0, r - 0.65);
  ctx.strokeStyle = '#b9d4fc55';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();
}

function drawGiant(ctx, site) {
  const { x, y, radius: r } = site;
  function rings(start, end) {
    for (let i = 0; i < 15; i += 1) {
      const span = r + 9 + i * 2.35;
      ellipse(ctx, x, y, span, span * 0.26, -0.30, start, end);
      ctx.lineWidth = i % 4 === 0 ? 2.1 : 1.35;
      ctx.strokeStyle = ['#f3d4bda6', '#bd9bbd80', '#b87a8178', '#ebbb9e58'][i % 4];
      ctx.stroke();
    }
  }
  rings(Math.PI, TAU);
  sphere(ctx, site, ['#ffdab7', '#d29a8c', '#754867'], (radius) => {
    ctx.rotate(-0.21);
    const bands = ['#e6b291', '#f7d2af', '#b8787b', '#f6c592', '#945d74', '#fac9a4', '#c8848a', '#b96579'];
    bands.forEach((color, index) => {
      const y = -radius + 10 + index * 12;
      ctx.beginPath();
      ctx.moveTo(-radius - 8, y);
      ctx.bezierCurveTo(-15, y + 10, 12, y - 9, radius + 8, y + 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = index % 3 === 1 ? 8 : 4;
      ctx.stroke();
    });
    ellipse(ctx, 17, 9, 14, 5, -0.13);
    ctx.strokeStyle = '#ffd5b29b';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  rings(0, Math.PI);
}

function drawOcean(ctx, site) {
  sphere(ctx, site, ['#9ff1db', '#2e9c9e', '#184865'], () => {
    polygon(ctx, [[-36, -12], [-21, -24], [-9, -21], [-3, -14], [13, -17], [21, -8],
      [8, -2], [0, 12], [-11, 9], [-23, 18], [-35, 11]], '#378376');
    line(ctx, [[-35, -10], [-21, -23], [-9, -20], [-3, -13], [12, -16], [20, -8],
      [8, -2], [0, 11], [-11, 8], [-23, 17], [-34, 11]], '#a6ebc0aa', 1.6);
    polygon(ctx, [[9, 28], [18, 16], [31, 12], [36, 18], [30, 32]], '#4ca993');
    for (let i = 0; i < 7; i += 1) {
      const y = -26 + i * 8;
      ctx.beginPath();
      ctx.moveTo(-37, y + (i % 2 ? 11 : 0));
      ctx.bezierCurveTo(-17, y - 11, 11, y + 15, 38, y - 2);
      ctx.strokeStyle = i % 2 ? '#ceffe16b' : '#84e2df4b';
      ctx.lineWidth = i % 3 ? 1 : 3.2;
      ctx.stroke();
    }
  });
}

function drawIce(ctx, site) {
  sphere(ctx, site, ['#ecfaff', '#85c7e6', '#406c9b'], () => {
    polygon(ctx, [[-32, -14], [-17, -31], [1, -28], [-3, -14], [-16, -8]], '#def6ff');
    polygon(ctx, [[-30, -5], [-16, -8], [-6, 3], [-16, 14], [-28, 17]], '#a0cce9');
    polygon(ctx, [[-6, 3], [7, -8], [23, 0], [17, 9], [22, 22], [-2, 31], [-16, 14]], '#d1e8f6');
    polygon(ctx, [[7, -8], [6, -24], [21, -17], [33, 5], [23, 0]], '#b9d8ed');
    const fissures = [
      [[-33, -11], [-16, -8], [-6, 3], [7, -8], [6, -26]],
      [[-6, 3], [-16, 14], [-12, 23], [-8, 31]], [[7, -8], [23, 0], [17, 9], [24, 25]],
      [[-16, 14], [-28, 17]], [[17, 9], [32, 7]],
    ];
    for (const fissure of fissures) {
      line(ctx, fissure, '#376d9b9e', 2.7);
      line(ctx, fissure, '#b9eeff', 0.75);
    }
    ellipse(ctx, -10, -15, 6, 3, -0.5);
    ctx.fillStyle = '#f6ffffa6';
    ctx.fill();
  });
}

function drawLava(ctx, site, random) {
  glow(ctx, site.x, site.y, 81, '#da574958', '#a13c5133');
  sphere(ctx, site, ['#cb735c', '#78434e', '#352940'], (r) => {
    for (let i = 0; i < 85; i += 1) {
      dot(ctx, (random() - 0.5) * r * 2, (random() - 0.5) * r * 2,
        0.3 + 1.5 * random(), i % 3 ? '#2a1e3880' : '#ffb27c63');
    }
    const cracks = [
      [[-32, -22], [-21, -16], [-14, -18], [-10, -7], [4, -2], [15, 13], [13, 25], [22, 35]],
      [[4, -2], [14, -12], [16, -22], [27, -27]], [[14, -12], [27, -8], [40, -13]],
      [[-10, -7], [-14, 5], [-27, 7], [-39, 18]], [[15, 13], [25, 15], [32, 28]],
      [[-14, 5], [-6, 15], [-13, 29], [-10, 40]], [[-21, -16], [-24, -29], [-30, -35]],
    ];
    for (const crack of cracks) {
      line(ctx, crack, '#f74e45aa', 4.2);
      line(ctx, crack, '#ffad62', 1.3);
    }
    dot(ctx, 4, -2, 2.3, '#ffe1a0');
  });
  for (let i = 0; i < 10; i += 1) {
    const angle = i * 2.4;
    const range = 43 + random() * 15;
    dot(ctx, site.x + Math.cos(angle) * range, site.y + Math.sin(angle) * range,
      0.5 + random(), '#ff916e9a');
  }
}

function drawDesert(ctx, site) {
  sphere(ctx, site, ['#ffcb8f', '#b26b51', '#663b4f'], (r) => {
    ctx.rotate(-0.44);
    for (let i = 0; i < 12; i += 1) {
      const y = -r + i * 9;
      ctx.beginPath();
      ctx.moveTo(-r - 14, y + 2);
      ctx.bezierCurveTo(-22, y - 18, 3, y + 20, r + 14, y - 3);
      ctx.strokeStyle = i % 3 ? '#ffd09355' : '#7838508d';
      ctx.lineWidth = i % 3 ? 1.4 : 6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-30, -2);
    ctx.bezierCurveTo(-16, -7, -9, -26, 8, -17);
    ctx.bezierCurveTo(24, -11, 25, 3, 13, 10);
    ctx.bezierCurveTo(0, 17, -11, 7, -19, 17);
    ctx.bezierCurveTo(-28, 25, -27, 6, -30, -2);
    ctx.fillStyle = '#819e62';
    ctx.fill();
    ctx.strokeStyle = '#c1d28b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, 13);
    ctx.bezierCurveTo(-18, -6, 2, 5, 16, -5);
    ctx.strokeStyle = '#a0ddc1';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    dot(ctx, 6, -10, 2.1, '#c9ee9a');
    dot(ctx, -3, 8, 1.3, '#d5eda5');
  });
}

function drawBelt(ctx, site, random) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(-0.39);
  for (let i = 0; i < 53; i += 1) {
    dot(ctx, (random() - 0.5) * 117, (random() - 0.5) * 43,
      0.35 + random() * 1.3, i % 2 ? '#807693' : '#d2a98c98');
  }
  const rocks = [[-38, 5, 8], [-24, -8, 12], [-10, 9, 8], [-3, -12, 5], [5, 0, 14],
    [12, 19, 6], [26, -8, 7], [27, 10, 10], [43, -3, 5], [-38, -10, 4]];
  for (const [x, y, radius] of rocks) {
    const edge = Array.from({ length: 7 }, (_, index) => {
      const angle = index * TAU / 7;
      const reach = radius * (0.75 + random() * 0.35);
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
    });
    polygon(ctx, edge, '#5c5269');
    polygon(ctx, [[x - 2, y + 1], edge[3], edge[4], edge[5], edge[6]], '#b89b95');
    polygon(ctx, [[x - 2, y + 1], edge[6], edge[0], edge[1]], '#8a6d78');
    line(ctx, [edge[3], edge[4], edge[5], edge[6]], '#dfc4a9a6');
  }
  ctx.restore();
}

function drawDock(ctx, site) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(-0.23);
  glow(ctx, 0, 0, 51, '#64ddeb4d', '#439bc129');
  ellipse(ctx, 0, 0, 31);
  ctx.strokeStyle = '#669db669';
  ctx.lineWidth = 1;
  ctx.stroke();
  line(ctx, [[-30, 0], [30, 0]], '#526c89', 5);
  for (const side of [-1, 1]) {
    box(ctx, side * 24 - 6, -13, 12, 26, '#354c64', '#96bcc8', 2);
    line(ctx, [[side * 24 - 3, -7], [side * 24 + 3, -7]], INK.cyan);
    line(ctx, [[side * 24 - 3, 7], [side * 24 + 3, 7]], INK.cyan);
  }
  polygon(ctx, [[-10, -17], [10, -17], [17, -7], [17, 7], [10, 17], [-10, 17], [-17, 7], [-17, -7]], '#9bbbcf');
  box(ctx, -11, -11, 22, 22, '#253d57', '#e0efec', 5);
  line(ctx, [[0, -7], [0, 7]], INK.amber, 2);
  ctx.restore();
}

function drawBeacon(ctx, site) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(-0.51);
  glow(ctx, 0, 0, 60, '#a46bff4c', '#52358937');
  line(ctx, [[-32, 0], [-5, 0], [22, 4]], '#887fa8', 3);
  polygon(ctx, [[-23, -6], [-5, -7], [3, -15], [9, -14], [13, -6], [24, -3], [30, 2],
    [22, 9], [7, 8], [1, 16], [-6, 12], [-8, 7], [-25, 6]], '#575879');
  polygon(ctx, [[-22, -6], [-5, -7], [3, -15], [9, -14], [13, -6], [24, -3], [12, 0], [-20, 0]], '#a7a0c0');
  polygon(ctx, [[-19, 10], [-12, 12], [-13, 17], [-22, 16]], '#726987');
  line(ctx, [[7, -11], [7, -25], [14, -25]], '#b1a0d8');
  glow(ctx, 8, -4, 14, '#e2b1fd', '#d992ff29');
  dot(ctx, 8, -4, 2.5, '#f5dafc');
  ctx.restore();
}

function bakeMap(ctx, seed) {
  const random = randomFrom(seed);
  drawSky(ctx, random);
  drawStar(ctx, random);
  for (const site of SITES) {
    switch (site.type) {
      case 'station': drawDock(ctx, site); break;
      case 'ocean': drawOcean(ctx, site); break;
      case 'asteroids': drawBelt(ctx, site, random); break;
      case 'gas': drawGiant(ctx, site); break;
      case 'ice': drawIce(ctx, site); break;
      case 'lava': drawLava(ctx, site, random); break;
      case 'beacon': drawBeacon(ctx, site); break;
      case 'desert': drawDesert(ctx, site); break;
    }
  }
}

function drawSignals(ctx, tick) {
  const beacon = siteById('pale');
  ctx.save();
  ctx.strokeStyle = '#cda0f3';
  ctx.lineWidth = 1;
  for (const offset of [0, 0.45]) {
    const phase = (tick / 156 + offset) % 1;
    ctx.globalAlpha = 0.35 * (1 - phase);
    const radius = 22 + phase * 28;
    ellipse(ctx, beacon.x, beacon.y - 8, radius, radius * 0.76, -0.51, 3.3, 5.8);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, STAR.x, STAR.y, 136, `rgba(255, 157, 82, ${0.060 + Math.sin(tick / 42) * 0.025})`);
}

function drawCourse(ctx, ship, site, tick) {
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const length = Math.hypot(dx, dy);
  const padding = site.radius + 16;
  if (length <= padding + 20) return;

  const ux = dx / length;
  const uy = dy / length;
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -(tick / 9) % 11;
  line(ctx, [[ship.x + ux * 20, ship.y + uy * 20], [site.x - ux * padding, site.y - uy * padding]], '#7fe6ec9b', 1.35);
  ctx.restore();
}

function drawReticle(ctx, site, color, selected = false) {
  const r = site.radius + 12;
  ctx.save();
  ctx.translate(site.x, site.y);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    line(ctx, [[x * (r - 12), y * r], [x * r, y * r], [x * r, y * (r - 12)]], color, selected ? 2 : 1.2);
  }
  if (selected) diamond(ctx, 0, -r - 6, 3.4, color, true);
  ctx.restore();
}

function drawSiteRanges(ctx, state, course) {
  ctx.save();
  ctx.setLineDash([3, 5]);
  ctx.lineWidth = 1.1;
  for (const site of SURVEY_SITES) {
    if (!state.charted.has(site.id)) continue;
    if (site.trait === 'ice' && !state.harvested.has(site.id)) {
      ellipse(ctx, site.x, site.y, FUEL.intakeRadius);
      ctx.strokeStyle = '#9beaff7a';
      ctx.stroke();
    }
    if (site.trait === 'storm') {
      ellipse(ctx, site.x, site.y, STORM.radius);
      ctx.strokeStyle = '#ff8d787a';
      ctx.stroke();
    }
  }
  if (course?.type === 'station' && state.departed) {
    ellipse(ctx, course.x, course.y, FLIGHT.dockingRadius);
    ctx.strokeStyle = '#9beaff92';
    ctx.stroke();
  }
  ctx.restore();
}

function drawPulse(ctx, state) {
  if (!state.pulse) return;
  const { x, y, id, tick } = state.pulse;
  const age = state.tick - tick;
  const fade = Math.max(0, (age - SCAN.answerTicks) / (SCAN.durationTicks - SCAN.answerTicks));
  const reach = Math.max(17, distance(state.pulse, siteById(id)));
  const radius = age < SCAN.answerTicks
    ? reach * age / SCAN.answerTicks
    : reach + (SCAN.range + 37 - reach) * fade;

  ctx.save();
  ctx.globalAlpha = 1 - fade;
  ellipse(ctx, x, y, radius);
  ctx.fillStyle = '#59d3e413';
  ctx.fill();
  ctx.strokeStyle = '#64f0ff44';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#adfaff';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (radius > 12) {
    ellipse(ctx, x, y, radius - 11);
    ctx.strokeStyle = '#80ecff72';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSiteLabel(ctx, site, surveyed, selected) {
  const title = { size: 16, face: SANS, weight: 730, align: 'center', color: selected ? INK.cyan : INK.white };
  const status = { size: 10, tracking: 0.7, align: 'center', color: surveyed ? site.hue : INK.muted };
  font(ctx, title);
  const width = ctx.measureText(site.name).width;
  const x = site.labelX + 5;
  ctx.save();
  ctx.shadowColor = '#070c1c';
  ctx.shadowBlur = 8;
  text(ctx, site.name, x, site.labelY, title);
  text(ctx, site.className, site.labelX, site.labelY + 17, status);
  diamond(ctx, x - width / 2 - 9, site.labelY - 5.5, 3, site.hue, surveyed || site.type === 'station');
  ctx.restore();
}

function drawDrift(ctx, ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(Math.atan2(ship.vy, ship.vx));
  const length = 30 + speed * 0.58;
  ctx.setLineDash([3, 3]);
  line(ctx, [[16, 0], [length, 0]], '#a0d9ffb0', 1.4);
  ctx.setLineDash([]);
  line(ctx, [[length - 6, -4], [length, 0], [length - 6, 4]], '#b7e7ff', 1.5);
  ctx.restore();
}

function drawShip(ctx, ship, course, tick) {
  const { x, y, heading, burn } = ship;
  drawDrift(ctx, ship);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  if (burn > 0) {
    const flicker = 4 * Math.sin(tick * 0.7) + 2 * Math.cos(tick * 1.4);
    const tip = -17 - burn * (26 + flicker);
    glow(ctx, -21, 0, 27, '#ff974aa7', '#ff8a5824');
    polygon(ctx, [[-11, -5], [tip + 10, -6], [tip, 0], [tip + 10, 6], [-11, 5]], '#ed783aac');
    polygon(ctx, [[-11, -4], [tip + 5, 0], [-11, 4]], '#ffb85d');
    polygon(ctx, [[-10, -2.5], [tip + 13, 0], [-10, 2.5]], '#fff2ab');
    for (let i = 0; i < 5; i += 1) {
      const streak = (tick * 0.9 + i * 8) % 32;
      dot(ctx, -31 - streak, Math.sin(i * 2.4) * (3 + streak * 0.14), 1.35 - streak * 0.025, '#ffad677e');
    }
  }
  const body = [[20, 0], [-14, -11], [-10, -4], [-15, -3], [-15, 3], [-10, 4], [-14, 11]];
  polygon(ctx, body, '#c4d8e5');
  polygon(ctx, [[20, 0], [-14, 11], [-8, 3], [-15, 3], [-5, 1]], '#7894b3');
  trace(ctx, body, true);
  ctx.strokeStyle = '#f3fbff';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  polygon(ctx, [[9, 0], [-3, -3.2], [-8, 0], [-3, 3.2]], '#36546c');
  line(ctx, [[-12, -2.5], [-12, 2.5]], INK.amber, 2);
  dot(ctx, -10, -7, 1.5, INK.cyan);
  dot(ctx, -10, 7, 1.5, INK.amber);
  ctx.restore();

  const labelOnLeft = x > MAP.x + MAP.width - 100
    || (course && course.x > x && x > MAP.x + 92 && distance(ship, course) < 160);
  ctx.save();
  ctx.shadowColor = '#050b1c';
  ctx.shadowBlur = 7;
  text(ctx, 'KESTREL', x + (labelOnLeft ? -21 : 21), y - 16, {
    size: 11, weight: 750, tracking: 1, align: labelOnLeft ? 'right' : 'left', color: INK.amber,
  });
  ctx.restore();
}

function drawHud(ctx, state) {
  const { fuel, data, salvage, science, hull } = state.inventory;
  const sol = solAt(state.tick);
  const title = { size: 35, face: SANS, weight: 830, tracking: 1.4 };
  text(ctx, 'KESTREL', 24, 65, title);
  const titleWidth = ctx.measureText('KESTREL').width;
  text(ctx, 'DRIFT', 36 + titleWidth, 65, { ...title, color: INK.amber });
  text(ctx, 'WAYFARER SURVEY EXPEDITION', 25, 89, { size: 11, tracking: 1.9, color: INK.muted });

  const fuelColor = fuel <= FUEL.warning ? INK.red : INK.amber;
  const stats = [
    { x: 360, width: 186, label: 'FUEL', value: Math.round(fuel), color: fuelColor, fill: fuel / FUEL.capacity },
    { x: 556, width: 132, label: 'DATA', value: data, color: INK.cyan },
    { x: 698, width: 132, label: 'SALVAGE', value: salvage, color: INK.violet },
    { x: 840, width: 132, label: 'SCIENCE', value: science, color: INK.green },
    { x: 982, width: 132, label: 'HULL', value: `${hull}%`, color: hull > 40 ? INK.white : INK.red },
    { x: 1124, width: 132, label: 'SOLS', value: String(sol).padStart(2, '0'), color: INK.white, suffix: ` / ${SOL_LIMIT}` },
  ];
  for (const { x, width, label, value, color, suffix, fill } of stats) {
    box(ctx, x, 24, width, 75, INK.panel, INK.border);
    text(ctx, label, x + 14, 45, { size: 11, color: INK.muted, tracking: 1.4, weight: 700 });
    text(ctx, `${value}`, x + 13, 74, { size: 25, color, weight: 750 });
    if (suffix) text(ctx, suffix, x + 47, 73, { size: 13, color: INK.muted });
    if (fill !== undefined) {
      const track = width - 28;
      box(ctx, x + 14, 83, track, 5, '#3c303e', null, 2);
      if (fill > 0) box(ctx, x + 14, 83, track * fill, 5, color, null, 2);
    }
  }
}

function drawMap(ctx, art, state, hovered, tick) {
  const course = siteById(state.courseId);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.width, MAP.height, 9);
  ctx.clip();
  ctx.drawImage(art, MAP.x, MAP.y, MAP.width, MAP.height);
  drawSignals(ctx, tick);
  drawSiteRanges(ctx, state, course);
  if (course) drawCourse(ctx, state.ship, course, tick);
  drawPulse(ctx, state);
  if (hovered && hovered !== course && !state.debrief) drawReticle(ctx, hovered, '#b9c8e3a0');
  if (course) drawReticle(ctx, course, INK.cyan, true);
  for (const site of SITES) drawSiteLabel(ctx, site, state.charted.has(site.id), site === course);
  text(ctx, 'WAYFARER STAR', STAR.x, STAR.y + 82, { size: 10, tracking: 1.6, align: 'center', color: '#d3b69e' });
  drawShip(ctx, state.ship, course, tick);
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.width, MAP.height, 9);
  ctx.strokeStyle = INK.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, 'WAYFARER SYSTEM', 46, 147, { size: 13, tracking: 1.9, weight: 700 });
  let heading = 'NO COURSE SET';
  if (state.debrief?.reason === 'docked') heading = 'DOCKED AT WAYFARER';
  else if (course) heading = `COURSE  ${course.name} / ${Math.round(distance(state.ship, course))} u`;
  text(ctx, heading, 46, 171, { size: 12, color: course ? INK.cyan : INK.muted });
  text(ctx, `${state.charted.size} / ${SURVEY_SITES.length} SURVEYED`, 902, 147,
    { size: 12, align: 'right', tracking: 1, color: INK.muted });
}

function drawLog(ctx, state, offset) {
  const { x, y, width, height } = LOG;
  box(ctx, x, y, width, height, INK.panel, INK.border, 9);
  text(ctx, "SHIP'S LOG", x + 20, y + 36, { size: 23, face: SANS, weight: 760, tracking: 1 });
  text(ctx, 'SOL', x + 20, y + 59, { size: 10, tracking: 1.5, color: INK.faint });
  text(ctx, 'FLIGHT RECORD', x + 74, y + 59, { size: 10, tracking: 1.5, color: INK.faint });
  line(ctx, [[x + 17, y + 69], [x + width - 17, y + 69]], INK.border);
  const visible = state.log.slice(offset, offset + LOG.visible);
  const messageStyle = { size: 14, face: SANS, color: INK.white };
  visible.forEach((entry, index) => {
    const top = y + 76 + index * LOG_ROW;
    const [kind, color] = LOG_KINDS[entry.kind];
    if (offset + index === 0) {
      box(ctx, x + 11, top, width - 22, LOG_ROW - 2, '#24334f', '#405878', 5);
      box(ctx, x + 11, top + 3, 2.5, LOG_ROW - 8, color, null, 1);
    } else {
      line(ctx, [[x + 18, top + LOG_ROW - 2], [x + width - 18, top + LOG_ROW - 2]], INK.line);
    }
    text(ctx, String(entry.sol).padStart(2, '0'), x + 20, top + 27, { size: 15, weight: 650, color: INK.muted });
    diamond(ctx, x + 58, top + 13, 2.5, color, offset + index === 0);
    text(ctx, kind, x + 74, top + 17, { size: 10, color, weight: 700, tracking: 1.05 });
    const lines = wrap(ctx, entry.text, width - 97, messageStyle);
    lines.forEach((row, index) => text(ctx, row, x + 74, top + 34 + index * 16, messageStyle));
  });
  const footer = state.log.length > LOG.visible ? `${state.log.length} entries · scroll to review` : `${state.log.length} ${state.log.length === 1 ? 'entry' : 'entries'}`;
  text(ctx, footer, x + 20, y + height - 20, { size: 11, color: INK.muted });
  if (state.log.length > LOG.visible) {
    const trackHeight = LOG.visible * LOG_ROW - 4;
    const thumbHeight = trackHeight * LOG.visible / state.log.length;
    const top = y + 76 + trackHeight * offset / state.log.length;
    box(ctx, x + width - 8, top, 2, thumbHeight, '#667fa8', null, 1);
  }
}

function drawButton(ctx, button, label, pointer, color, align = 'center') {
  const { x, y, width, height } = button;
  const hover = contains(button, pointer);
  box(ctx, x, y, width, height, hover ? '#31445d' : '#1a2940', hover ? color : '#46597a', 5);
  text(ctx, label, align === 'left' ? x + 12 : x + width / 2, y + height / 2 + 5,
    { size: 13, color, align, tracking: 0.3, weight: 660 });
}

function drawCard(ctx, state, site, pointer) {
  const { x, y, width, height } = SITE_CARD;
  const surveyed = state.charted.has(site.id);
  const trait = surveyed ? TRAITS[site.trait] : null;
  const range = distance(state.ship, site);
  box(ctx, x, y, width, height, '#10192bf5', trait ? `${trait.color}88` : INK.border, 8);
  text(ctx, site.name, x + 15, y + 27, { size: 19, face: SANS, weight: 740 });
  diamond(ctx, x + width - 18, y + 21, 4, trait ? trait.color : site.hue, surveyed);

  let result;
  let detail;
  if (site.type === 'station') {
    result = site.className;
    detail = 'Return here to file your survey.';
  } else if (trait) {
    const reward = surveyYield(site).replaceAll('  ·  ', ' · ');
    result = reward ? `${trait.title} — ${reward}` : trait.title;
    detail = state.harvested.has(site.id) ? 'Fuel ice collected.' : site.description;
  } else {
    result = state.pulse?.id === site.id ? 'SCAN IN PROGRESS' : 'UNSURVEYED';
    detail = range > SCAN.range ? `${Math.round(range)} u away · scanner range ${SCAN.range} u.` : 'In range. Press Space or click Scan.';
  }
  const resultStyle = { size: 12, weight: 700, color: trait?.color ?? INK.cyan };
  const lines = wrap(ctx, result, width - 30, resultStyle);
  lines.forEach((row, index) => text(ctx, row, x + 15, y + 50 + index * 15, resultStyle));
  const detailStyle = { size: 13, face: SANS, color: INK.muted };
  wrap(ctx, detail, width - 30, detailStyle).forEach((row, index) => {
    text(ctx, row, x + 15, y + 51 + lines.length * 15 + index * 16, detailStyle);
  });
  drawButton(ctx, COURSE_BUTTON, 'Set course', pointer, INK.cyan, 'left');
  const marked = site.id === state.courseId;
  const arrow = COURSE_BUTTON.x + COURSE_BUTTON.width - 17;
  text(ctx, marked ? '✓' : '↗', arrow, COURSE_BUTTON.y + 20, { size: 14, color: INK.cyan, align: 'center' });
}

function drawBanner(ctx, state) {
  const discovery = state.discovery;
  if (!discovery || state.tick - discovery.tick > SURVEY_BANNER_TICKS) return;
  const site = siteById(discovery.id);
  if (site.trait !== 'garden') return;
  const color = TRAITS.garden.color;
  box(ctx, 637, 162, 265, 65, '#1c2d2cf5', '#93c48c', 6);
  diamond(ctx, 660, 194, 8, color);
  diamond(ctx, 660, 194, 3, color, true);
  text(ctx, 'GARDEN DISCOVERED', 680, 183, { size: 11, tracking: 1.1, weight: 700, color });
  text(ctx, surveyYield(site), 680, 210, { size: 24, weight: 780, color });
}

function drawControls(ctx, state, pointer) {
  box(ctx, MAP.x, 712, MAP.width, 64, INK.panel, INK.border, 9);
  box(ctx, 39, 732, 50, 23, '#202b43', '#3a4a66', 4);
  text(ctx, 'WASD', 64, 748, { size: 11, align: 'center', weight: 700 });
  box(ctx, 94, 732, 69, 23, '#202b43', '#3a4a66', 4);
  text(ctx, '↑ ← ↓ →', 128.5, 748, { size: 12, align: 'center', weight: 700 });
  text(ctx, 'Thrust / counter-thrust', 175, 748, { size: 13, face: SANS, color: INK.muted });
  line(ctx, [[342, 731], [342, 755]], INK.border);
  text(ctx, 'Click site', 359, 748, { size: 12, weight: 650 });
  text(ctx, 'Mark course', 442, 748, { size: 13, face: SANS, color: INK.muted });
  line(ctx, [[537, 731], [537, 755]], INK.border);
  const speed = Math.round(Math.hypot(state.ship.vx, state.ship.vy));
  text(ctx, 'DRIFT', 553, 748, { size: 11, color: INK.muted, tracking: 0.8 });
  text(ctx, `${speed} u/s`, 602, 748, { size: 13, color: INK.cyan, weight: 650 });
  drawButton(ctx, SCAN_BUTTON, state.pulse ? 'PULSE IN FLIGHT' : 'SPACE  /  SCAN', pointer, INK.cyan);
}

function drawDebrief(ctx, state, pointer) {
  const { debrief, inventory } = state;
  const x = 261;
  const y = 239;
  const width = 426;
  const height = 329;
  const subtitles = {
    docked: 'Docked at Wayfarer', expired: 'Sol limit reached', lost: 'Hull failed',
  };
  box(ctx, MAP.x + 1, MAP.y + 1, MAP.width - 2, MAP.height - 2, '#070b1a26', null, 9);
  ctx.save();
  ctx.shadowColor = '#02040dea';
  ctx.shadowBlur = 27;
  ctx.shadowOffsetY = 8;
  box(ctx, x, y, width, height, '#121a2efa', '#cfaa7b', 12);
  ctx.restore();

  text(ctx, 'MISSION DEBRIEF', x + 26, y + 39, { size: 12, weight: 700, tracking: 2, color: INK.amber });
  text(ctx, subtitles[debrief.reason], x + 26, y + 76, { size: 25, face: SANS, weight: 800 });
  text(ctx, `SOL ${debrief.time}`, x + 26, y + 103, { size: 13, weight: 700, tracking: 1.1, color: INK.muted });
  box(ctx, x + 326, y + 26, 74, 87, '#30293a', '#a68765', 8);
  text(ctx, 'GRADE', x + 363, y + 46, { size: 10, tracking: 1.2, color: INK.amber, align: 'center' });
  text(ctx, debrief.grade, x + 363, y + 94, { size: 49, weight: 830, color: INK.amber, align: 'center' });

  const results = [['DATA', inventory.data, INK.cyan], ['SALVAGE', inventory.salvage, INK.violet],
    ['SCIENCE', inventory.science, INK.green]];
  results.forEach(([label, value, color], index) => {
    const left = x + 26 + index * 126;
    box(ctx, left, y + 132, 122, 70, '#1c2841', '#354465', 5);
    text(ctx, label, left + 12, y + 153, { size: 10, weight: 700, tracking: 1.15, color: INK.muted });
    text(ctx, String(value), left + 12, y + 185, { size: 24, weight: 750, color });
  });
  text(ctx, `SCORE  ${debrief.score}`, x + 26, y + 237, { size: 19, weight: 720, color: INK.amber });
  text(ctx, `−${debrief.time} SOLS`, x + width - 26, y + 236,
    { size: 12, align: 'right', color: INK.muted, tracking: 1 });
  drawButton(ctx, REPLAY_BUTTON, 'Press Enter — fly again', pointer, INK.amber);
}

export function createRenderer(canvas, seed = 1) {
  const context = canvas.getContext('2d');
  const art = canvas.ownerDocument.createElement('canvas');
  const artContext = art.getContext('2d');
  const view = { x: 0, y: 0, scale: 1 };
  let artScale = 0;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(bounds.width * ratio));
    const height = Math.max(1, Math.round(bounds.height * ratio));
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FRAME.width, height / FRAME.height);
    view.x = (width - FRAME.width * view.scale) / 2;
    view.y = (height - FRAME.height * view.scale) / 2;

    const pixels = view.scale > 1.1 ? 2 : 1;
    if (pixels === artScale) return;
    artScale = pixels;
    art.width = MAP.width * pixels;
    art.height = MAP.height * pixels;
    artContext.setTransform(pixels, 0, 0, pixels, -MAP.x * pixels, -MAP.y * pixels);
    bakeMap(artContext, seed);
  }

  function toLogical(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const x = ((clientX - bounds.left) * canvas.width / bounds.width - view.x) / view.scale;
    const y = ((clientY - bounds.top) * canvas.height / bounds.height - view.y) / view.scale;
    return x >= 0 && x <= FRAME.width && y >= 0 && y <= FRAME.height ? { x, y } : null;
  }

  function draw(state, { pointer = null, offset = 0, tick = state.tick } = {}) {
    const card = siteById(state.cardId);
    const hovered = contains(MAP, pointer) && !(card && contains(SITE_CARD, pointer)) ? siteAt(pointer) : null;
    const actionable = state.debrief ? contains(REPLAY_BUTTON, pointer) : contains(SCAN_BUTTON, pointer)
      || (card && contains(COURSE_BUTTON, pointer)) || hovered;
    canvas.style.cursor = actionable ? 'pointer' : 'default';

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = INK.space;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(context, state);
    drawMap(context, art, state, hovered, tick);
    drawLog(context, state, offset);
    drawControls(context, state, state.debrief ? null : pointer);
    if (state.debrief) drawDebrief(context, state, pointer);
    else {
      if (card) drawCard(context, state, card, pointer);
      drawBanner(context, state);
      if (!state.active && !card) {
        text(context, 'READY AT WAYFARER', 45, 650, { size: 15, weight: 760, color: INK.cyan });
        text(context, 'Thrust to launch. Survey and return by Sol 30.', 45, 676,
          { size: 14, face: SANS, color: INK.muted });
      }
    }
  }

  return { resize, toLogical, draw };
}
