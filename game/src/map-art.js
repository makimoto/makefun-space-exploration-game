// map-art.js — bakes the static Wayfarer chart onto an offscreen canvas.
// The sky, the star and every body's surface are painted once per seed (and
// once more when Verdancy is charted and its oasis appears); the live frame
// then only blits this picture and draws the moving parts over it.
// All randomness flows from one seeded generator, consumed in a fixed order,
// so a given seed always bakes the identical chart.

import { box, dot, ellipse, glow, INK, line, polygon, TAU } from './canvas.js';
import { MAP, STAR } from './config.js';
import { SITES } from './starmap.js';

// Small linear-congruential generator: cheap, portable, and stable across
// browsers, which is all the chart baking needs.
function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function paintSky(ctx, next) {
  const wash = ctx.createLinearGradient(MAP.x, MAP.y, MAP.x + MAP.width, MAP.y + MAP.height);
  wash.addColorStop(0, '#111936');
  wash.addColorStop(0.5, '#0a1129');
  wash.addColorStop(1, '#141530');
  ctx.fillStyle = wash;
  ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);

  // Nebula glows anchor the chart's two corners and warm the star's field.
  glow(ctx, 779, 220, 385, '#3b2b735e', '#25295f38');
  glow(ctx, 191, 557, 370, '#182f6463', '#202b5b28');
  glow(ctx, STAR.x, STAR.y, 287, '#72483627', '#81574119');

  // A diagonal dust band drifting down-left across the system.
  for (let i = 0; i < 72; i += 1) {
    const x = 32 + next() * 910;
    const y = 620 - x * 0.44 + (next() - 0.5) * 197;
    glow(ctx, x, y, 24 + next() * 69, '#7868bf0d', '#405a9e09');
  }
  // The star field: mostly faint points, a rare few with cross sparkle.
  for (let i = 0; i < 414; i += 1) {
    const x = MAP.x + next() * MAP.width;
    const y = MAP.y + next() * MAP.height;
    const brightness = next();
    dot(ctx, x, y, 0.35 + brightness ** 5 * 1.3, brightness > 0.85 ? '#c7ddffb0' : '#8badeb49');
    if (brightness > 0.985) {
      glow(ctx, x, y, 10, '#96beff55', '#637ad91a');
      line(ctx, [[x - 4, y], [x + 4, y]], '#b9d3ff78');
      line(ctx, [[x, y - 4], [x, y + 4]], '#b9d3ff78');
    }
  }

  // Chart graticule.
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

  // Orbit rings around the star, squashed to the chart's perspective.
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = '#8b99d445';
  for (const radius of [108, 181, 263, 377, 473]) {
    ellipse(ctx, STAR.x, STAR.y, radius, radius * 0.67, -0.18);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function paintStar(ctx, next) {
  const { x, y, radius: r } = STAR;
  glow(ctx, x, y, 149, '#ffac446e', '#d8774037');
  glow(ctx, x, y, 99, '#ffd291b3', '#ff995254');

  ctx.save();
  ctx.translate(x, y);
  // Corona filaments: short curved strokes licking off the limb.
  for (let i = 0; i < 88; i += 1) {
    const angle = (i * TAU) / 88;
    const length = 1 + next() ** 2 * 23;
    const bend = (next() - 0.5) * 0.32;
    const base = r - 4;
    const midAngle = angle + bend * 0.3;
    const tipAngle = angle + bend;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * base, Math.sin(angle) * base);
    ctx.quadraticCurveTo(
      Math.cos(midAngle) * (r + length * 0.8), Math.sin(midAngle) * (r + length * 0.8),
      Math.cos(tipAngle) * (r + length), Math.sin(tipAngle) * (r + length),
    );
    ctx.strokeStyle = i % 5 ? '#fea36437' : '#ffcc825d';
    ctx.lineWidth = i % 5 ? 1 : 1.6;
    ctx.stroke();
  }
  // The disc itself, lit from its upper left.
  const disc = ctx.createRadialGradient(-18, -23, 3, 0, 0, r);
  disc.addColorStop(0, '#fff2b3');
  disc.addColorStop(0.47, '#f9bc6f');
  disc.addColorStop(0.82, '#ee9250');
  disc.addColorStop(1, '#db7647');
  dot(ctx, 0, 0, r, disc);
  ellipse(ctx, 0, 0, r - 0.5);
  ctx.strokeStyle = '#ffe2a5b0';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Granulation: hundreds of tiny curls clipped inside the limb.
  ellipse(ctx, 0, 0, r - 1);
  ctx.clip();
  for (let i = 0; i < 540; i += 1) {
    const angle = next() * TAU;
    const depth = Math.sqrt(next()) * r;
    const u = Math.cos(angle) * depth;
    const v = Math.sin(angle) * depth;
    const curl = next() * 6;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.quadraticCurveTo(u + curl, v + curl * 0.6, u + curl * 1.7, v + 1);
    ctx.strokeStyle = i % 3 === 0 ? '#fff1ae50' : '#a63d3530';
    ctx.lineWidth = 0.55 + next() * 0.9;
    ctx.stroke();
  }
  ctx.restore();

  // The surveyed corona limit — the ring the ship must not cross.
  ctx.save();
  ctx.setLineDash([2, 5]);
  ellipse(ctx, x, y, STAR.coronaRadius);
  ctx.strokeStyle = '#ffd18e67';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

// Shared body painter: a lit sphere with a detail pass, a terminator shadow
// falling to the lower right, and a thin atmospheric rim.
function paintSphere(ctx, site, stops, detailPass) {
  const r = site.radius;
  ctx.save();
  ctx.translate(site.x, site.y);
  ellipse(ctx, 0, 0, r);
  ctx.clip();
  const surface = ctx.createRadialGradient(-r * 0.38, -r * 0.46, 2, 0, 0, r * 1.13);
  stops.forEach((color, index) => surface.addColorStop(index / (stops.length - 1), color));
  ctx.fillStyle = surface;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  detailPass(r);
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

function paintGiant(ctx, site) {
  const { x, y, radius: r } = site;
  // Rings are drawn in two arcs so the planet's body occludes the far half.
  const ringArc = (start, end) => {
    for (let i = 0; i < 15; i += 1) {
      const span = r + 9 + i * 2.35;
      ellipse(ctx, x, y, span, span * 0.26, -0.3, start, end);
      ctx.lineWidth = i % 4 === 0 ? 2.1 : 1.35;
      ctx.strokeStyle = ['#f3d4bda6', '#bd9bbd80', '#b87a8178', '#ebbb9e58'][i % 4];
      ctx.stroke();
    }
  };
  ringArc(Math.PI, TAU);
  paintSphere(ctx, site, ['#ffdab7', '#d29a8c', '#754867'], (radius) => {
    ctx.rotate(-0.21);
    const bands = ['#e6b291', '#f7d2af', '#b8787b', '#f6c592', '#945d74', '#fac9a4', '#c8848a', '#b96579'];
    bands.forEach((color, index) => {
      const bandY = -radius + 10 + index * 12;
      ctx.beginPath();
      ctx.moveTo(-radius - 8, bandY);
      ctx.bezierCurveTo(-15, bandY + 10, 12, bandY - 9, radius + 8, bandY + 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = index % 3 === 1 ? 8 : 4;
      ctx.stroke();
    });
    ellipse(ctx, 17, 9, 14, 5, -0.13);
    ctx.strokeStyle = '#ffd5b29b';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ringArc(0, Math.PI);
}

function paintOcean(ctx, site) {
  paintSphere(ctx, site, ['#9ff1db', '#2e9c9e', '#184865'], () => {
    const continent = [[-36, -12], [-21, -24], [-9, -21], [-3, -14], [13, -17], [21, -8],
      [8, -2], [0, 12], [-11, 9], [-23, 18], [-35, 11]];
    polygon(ctx, continent, '#378376');
    line(ctx, [...continent.slice(0, -1).map(([px, py]) => [px + 1, py + 1]), [-34, 11]], '#a6ebc0aa', 1.6);
    polygon(ctx, [[9, 28], [18, 16], [31, 12], [36, 18], [30, 32]], '#4ca993');
    for (let i = 0; i < 7; i += 1) {
      const waveY = -26 + i * 8;
      ctx.beginPath();
      ctx.moveTo(-37, waveY + (i % 2 ? 11 : 0));
      ctx.bezierCurveTo(-17, waveY - 11, 11, waveY + 15, 38, waveY - 2);
      ctx.strokeStyle = i % 2 ? '#ceffe16b' : '#84e2df4b';
      ctx.lineWidth = i % 3 ? 1 : 3.2;
      ctx.stroke();
    }
  });
}

function paintIce(ctx, site) {
  paintSphere(ctx, site, ['#ecfaff', '#85c7e6', '#406c9b'], () => {
    const plates = [
      [[-32, -14], [-17, -31], [1, -28], [-3, -14], [-16, -8]],
      [[-30, -5], [-16, -8], [-6, 3], [-16, 14], [-28, 17]],
      [[-6, 3], [7, -8], [23, 0], [17, 9], [22, 22], [-2, 31], [-16, 14]],
      [[7, -8], [6, -24], [21, -17], [33, 5], [23, 0]],
    ];
    const plateShades = ['#def6ff', '#a0cce9', '#d1e8f6', '#b9d8ed'];
    plates.forEach((plate, index) => polygon(ctx, plate, plateShades[index]));
    const fissures = [
      [[-33, -11], [-16, -8], [-6, 3], [7, -8], [6, -26]],
      [[-6, 3], [-16, 14], [-12, 23], [-8, 31]],
      [[7, -8], [23, 0], [17, 9], [24, 25]],
      [[-16, 14], [-28, 17]],
      [[17, 9], [32, 7]],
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

function paintLava(ctx, site, next) {
  glow(ctx, site.x, site.y, 81, '#da574958', '#a13c5133');
  paintSphere(ctx, site, ['#cb735c', '#78434e', '#352940'], (r) => {
    for (let i = 0; i < 85; i += 1) {
      dot(ctx, (next() - 0.5) * r * 2, (next() - 0.5) * r * 2,
        0.3 + 1.5 * next(), i % 3 ? '#2a1e3880' : '#ffb27c63');
    }
    const cracks = [
      [[-32, -22], [-21, -16], [-14, -18], [-10, -7], [4, -2], [15, 13], [13, 25], [22, 35]],
      [[4, -2], [14, -12], [16, -22], [27, -27]],
      [[14, -12], [27, -8], [40, -13]],
      [[-10, -7], [-14, 5], [-27, 7], [-39, 18]],
      [[15, 13], [25, 15], [32, 28]],
      [[-14, 5], [-6, 15], [-13, 29], [-10, 40]],
      [[-21, -16], [-24, -29], [-30, -35]],
    ];
    for (const crack of cracks) {
      line(ctx, crack, '#f74e45aa', 4.2);
      line(ctx, crack, '#ffad62', 1.3);
    }
    dot(ctx, 4, -2, 2.3, '#ffe1a0');
  });
  // Embers drifting off the limb.
  for (let i = 0; i < 10; i += 1) {
    const angle = i * 2.4;
    const range = 43 + next() * 15;
    dot(ctx, site.x + Math.cos(angle) * range, site.y + Math.sin(angle) * range,
      0.5 + next(), '#ff916e9a');
  }
}

// Verdancy reads as bare rust desert until it is charted; only then does the
// oasis show. The bake is redone at that moment (see render.js prepareMap).
function paintDesert(ctx, site, surveyed) {
  paintSphere(ctx, site, ['#ffcb8f', '#b26b51', '#663b4f'], (r) => {
    ctx.rotate(-0.44);
    for (let i = 0; i < 12; i += 1) {
      const duneY = -r + i * 9;
      ctx.beginPath();
      ctx.moveTo(-r - 14, duneY + 2);
      ctx.bezierCurveTo(-22, duneY - 18, 3, duneY + 20, r + 14, duneY - 3);
      ctx.strokeStyle = i % 3 ? '#ffd09355' : '#7838508d';
      ctx.lineWidth = i % 3 ? 1.4 : 6;
      ctx.stroke();
    }
    if (!surveyed) return;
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

function paintBelt(ctx, site, next) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(-0.39);
  for (let i = 0; i < 53; i += 1) {
    dot(ctx, (next() - 0.5) * 117, (next() - 0.5) * 43,
      0.35 + next() * 1.3, i % 2 ? '#807693' : '#d2a98c98');
  }
  const rockSeeds = [[-38, 5, 8], [-24, -8, 12], [-10, 9, 8], [-3, -12, 5], [5, 0, 14],
    [12, 19, 6], [26, -8, 7], [27, 10, 10], [43, -3, 5], [-38, -10, 4]];
  for (const [rockX, rockY, rockR] of rockSeeds) {
    const rim = [];
    for (let k = 0; k < 7; k += 1) {
      const angle = (k * TAU) / 7;
      const reach = rockR * (0.75 + next() * 0.35);
      rim.push([rockX + Math.cos(angle) * reach, rockY + Math.sin(angle) * reach]);
    }
    polygon(ctx, rim, '#5c5269');
    polygon(ctx, [[rockX - 2, rockY + 1], rim[3], rim[4], rim[5], rim[6]], '#b89b95');
    polygon(ctx, [[rockX - 2, rockY + 1], rim[6], rim[0], rim[1]], '#8a6d78');
    line(ctx, [rim[3], rim[4], rim[5], rim[6]], '#dfc4a9a6');
  }
  ctx.restore();
}

function paintDock(ctx, site) {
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

function paintBeacon(ctx, site) {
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

// One painter per site type; the chart order follows SITES so the seeded
// random sequence — and therefore the picture — is stable.
const PAINTERS = {
  station: (ctx, site) => paintDock(ctx, site),
  ocean: (ctx, site) => paintOcean(ctx, site),
  asteroids: (ctx, site, next) => paintBelt(ctx, site, next),
  gas: (ctx, site) => paintGiant(ctx, site),
  ice: (ctx, site) => paintIce(ctx, site),
  lava: (ctx, site, next) => paintLava(ctx, site, next),
  beacon: (ctx, site) => paintBeacon(ctx, site),
  desert: (ctx, site, next, gardenCharted) => paintDesert(ctx, site, gardenCharted),
};

export function bakeMap(ctx, seed, gardenCharted) {
  const next = seededRandom(seed);
  paintSky(ctx, next);
  paintStar(ctx, next);
  for (const site of SITES) PAINTERS[site.type](ctx, site, next, gardenCharted);
}
