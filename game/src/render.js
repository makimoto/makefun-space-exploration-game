import { diamond, dot, ellipse, font, glow, INK, line, polygon, SANS, text, trace } from './canvas.js';
import { COURSE_BUTTON, FLIGHT, FRAME, FUEL, MAP, REPLAY_BUTTON, SCAN, SCAN_BUTTON, SITE_CARD, STAR, STORM } from './config.js';
import { TRAITS } from './discoveries.js';
import { drawBanner, drawCard, drawControls, drawDebrief, drawHud, drawLog } from './hud.js';
import { contains } from './input.js';
import { bakeMap } from './map-art.js';
import { distance, siteAt, siteById, SITES, SURVEY_SITES } from './starmap.js';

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
  const targetPadding = site.radius + 6;
  const shipPadding = 12;
  if (length <= targetPadding + shipPadding) return;

  const ux = dx / length;
  const uy = dy / length;
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -(tick / 9) % 12;
  line(ctx, [[ship.x + ux * shipPadding, ship.y + uy * shipPadding],
    [site.x - ux * targetPadding, site.y - uy * targetPadding]], '#7fe6ecc4', 1.7);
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

function drawIntake(ctx, site) {
  const color = TRAITS.ice.color;
  const edge = site.x + FUEL.intakeRadius;
  ctx.save();
  ctx.setLineDash([5, 4]);
  ellipse(ctx, site.x, site.y, FUEL.intakeRadius);
  ctx.strokeStyle = `${color}40`;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.setLineDash([]);
  line(ctx, [[edge, site.y], [edge + 9, site.y]], color, 1.5);
  ctx.shadowColor = INK.space;
  ctx.shadowBlur = 5;
  text(ctx, `INTAKE +${site.reward.fuel}`, edge + 14, site.y + 4, { size: 12, color, tracking: 0.9, weight: 720 });
  ctx.restore();
}

function drawSiteRanges(ctx, state, course) {
  ctx.save();
  ctx.setLineDash([3, 5]);
  ctx.lineWidth = 1.1;
  for (const site of SURVEY_SITES) {
    if (!state.charted.has(site.id)) continue;
    if (site.trait === 'ice' && !state.harvested.has(site.id)) {
      drawIntake(ctx, site);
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
  const hue = surveyed && site.trait === 'garden' ? TRAITS.garden.color : site.hue;
  const status = { size: 12, tracking: 0.7, align: 'center', color: surveyed ? hue : INK.muted };
  font(ctx, title);
  const width = ctx.measureText(site.name).width;
  const x = site.labelX + 5;
  ctx.save();
  ctx.shadowColor = '#070c1c';
  ctx.shadowBlur = 8;
  text(ctx, site.name, x, site.labelY, title);
  text(ctx, site.className, site.labelX, site.labelY + 17, status);
  diamond(ctx, x - width / 2 - 9, site.labelY - 5.5, 3, hue, surveyed || site.type === 'station');
  ctx.restore();
}

function drawDrift(ctx, ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(Math.atan2(ship.vy, ship.vx));
  const length = 30 + speed * 0.58;
  ctx.setLineDash([4, 3]);
  line(ctx, [[16, 0], [length, 0]], '#a0d9ffe0', 2.2);
  ctx.setLineDash([]);
  polygon(ctx, [[length - 9, -4.5], [length, 0], [length - 9, 4.5]], '#d8f5ff');
  for (let i = 0; i < 6; i += 1) {
    ctx.globalAlpha = 0.76 - i * 0.11;
    dot(ctx, -23 - i * 7, 0, 1.7 - i * 0.17, '#a0d9ff');
  }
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
    size: 13, weight: 750, tracking: 1, align: labelOnLeft ? 'right' : 'left', color: INK.amber,
  });
  ctx.restore();
}

function drawMap(ctx, art, state, hovered, tick) {
  const course = siteById(state.courseId);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.width, MAP.height, 9);
  ctx.clip();
  ctx.drawImage(art, MAP.x, MAP.y, MAP.width, MAP.height);
  drawSignals(ctx, tick);
  const sectorStyle = { size: 12, tracking: 2.1, color: '#9aafd087' };
  text(ctx, 'INNER SYSTEM', 203, 199, sectorStyle);
  text(ctx, 'DEEP REACH', 899, 473, { ...sectorStyle, align: 'right' });
  if (course) drawCourse(ctx, state.ship, course, tick);
  drawPulse(ctx, state);
  drawSiteRanges(ctx, state, course);
  if (hovered && hovered !== course && !state.debrief) drawReticle(ctx, hovered, '#b9c8e3a0');
  if (course) drawReticle(ctx, course, INK.cyan, true);
  for (const site of SITES) drawSiteLabel(ctx, site, state.charted.has(site.id), site === course);
  text(ctx, 'WAYFARER STAR', STAR.x, STAR.y + STAR.coronaRadius + 19,
    { size: 12, tracking: 1.6, align: 'center', color: '#d3b69e' });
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

export function createRenderer(canvas, seed = 1) {
  const context = canvas.getContext('2d');
  const art = canvas.ownerDocument.createElement('canvas');
  const artContext = art.getContext('2d');
  const view = { x: 0, y: 0, scale: 1 };
  let artScale = 0;
  let paintedGarden;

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
  }

  function prepareMap(state) {
    const pixels = view.scale > 1.1 ? 2 : 1;
    const gardenCharted = state.charted.has('verdancy');
    if (pixels === artScale && gardenCharted === paintedGarden) return;
    artScale = pixels;
    paintedGarden = gardenCharted;
    if (art.width !== MAP.width * pixels || art.height !== MAP.height * pixels) {
      art.width = MAP.width * pixels;
      art.height = MAP.height * pixels;
    }
    artContext.setTransform(pixels, 0, 0, pixels, -MAP.x * pixels, -MAP.y * pixels);
    bakeMap(artContext, seed, gardenCharted);
  }

  function toLogical(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const x = ((clientX - bounds.left) * canvas.width / bounds.width - view.x) / view.scale;
    const y = ((clientY - bounds.top) * canvas.height / bounds.height - view.y) / view.scale;
    return x >= 0 && x <= FRAME.width && y >= 0 && y <= FRAME.height ? { x, y } : null;
  }

  function draw(state, { pointer = null, offset = 0, tick = state.tick } = {}) {
    prepareMap(state);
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
