import { box, dot, ellipse, glow, INK, line, polygon, TAU } from './canvas.js';
import { MAP, STAR } from './config.js';
import { SITES } from './starmap.js';

function randomFrom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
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

  ctx.save();
  ctx.setLineDash([2, 5]);
  ellipse(ctx, x, y, STAR.coronaRadius);
  ctx.strokeStyle = '#ffd18e67';
  ctx.lineWidth = 1.2;
  ctx.stroke();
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

function drawDesert(ctx, site, surveyed) {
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

export function bakeMap(ctx, seed, gardenCharted) {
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
      case 'desert': drawDesert(ctx, site, gardenCharted); break;
    }
  }
}
