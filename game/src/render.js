// render.js — the frame compositor. The baked chart (map-art.js) supplies the
// still picture; this module draws everything that moves or answers the
// pilot on top of it: signal rings, the plotted course, the scan pulse, site
// reticles and labels, Kestrel herself, and then the HUD panels from hud.js.
// It also owns the canvas geometry: resizing, the letterboxed view transform,
// and pointer conversion back into chart coordinates.

import { diamond, dot, ellipse, font, glow, INK, line, polygon, SANS, text, trace } from './canvas.js';
import {
  COURSE_BUTTON, FLIGHT, FRAME, FUEL, MAP, REPLAY_BUTTON, SCAN, SCAN_BUTTON, SITE_CARD, STAR, STORM,
} from './config.js';
import { TRAITS } from './discoveries.js';
import { drawBanner, drawCard, drawControls, drawDebrief, drawHud, drawLog, drawPaused } from './hud.js';
import { contains } from './input.js';
import { bakeMap } from './map-art.js';
import { distance, siteAt, siteById, SITES, SURVEY_SITES } from './starmap.js';

// The derelict's distress rings breathe outward on a slow cycle, and the
// star's glow swells almost imperceptibly — the two ambient motions.
function paintSignals(ctx, tick) {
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
  const shimmer = 0.06 + Math.sin(tick / 42) * 0.025;
  glow(ctx, STAR.x, STAR.y, 136, `rgba(255, 157, 82, ${shimmer})`);
}

// The plotted course: a dashed line trimmed so it starts clear of the ship
// and stops just short of the destination's rim.
function paintCourse(ctx, ship, site, tick) {
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const length = Math.hypot(dx, dy);
  const headClearance = 12;
  const tailClearance = site.radius + 6;
  if (length <= headClearance + tailClearance) return;
  const ux = dx / length;
  const uy = dy / length;
  ctx.save();
  // Brighter, heavier and longer-dashed than the ambient orbit guides, so
  // the plotted course reads as the ship's decision, not as chart furniture.
  ctx.setLineDash([11, 6]);
  ctx.lineDashOffset = -(tick / 9) % 17;
  line(ctx, [
    [ship.x + ux * headClearance, ship.y + uy * headClearance],
    [site.x - ux * tailClearance, site.y - uy * tailClearance],
  ], '#8ff4ff', 2.4);
  ctx.restore();
}

// Corner brackets around a site; the course target gets a heavier set and a
// diamond pip above it.
function paintReticle(ctx, site, color, selected = false) {
  const r = site.radius + 12;
  ctx.save();
  ctx.translate(site.x, site.y);
  for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [sx, sy] = corner;
    line(ctx, [[sx * (r - 12), sy * r], [sx * r, sy * r], [sx * r, sy * (r - 12)]],
      color, selected ? 2 : 1.2);
  }
  if (selected) diamond(ctx, 0, -r - 6, 3.4, color, true);
  ctx.restore();
}

// Rime's refuelling ring, with its callout kept clear of the planet's name.
function paintIntake(ctx, site) {
  const ink = TRAITS.ice.color;
  const edgeX = site.x + FUEL.intakeRadius;
  ctx.save();
  ctx.setLineDash([5, 4]);
  ellipse(ctx, site.x, site.y, FUEL.intakeRadius);
  ctx.strokeStyle = `${ink}40`;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.setLineDash([]);
  line(ctx, [[edgeX, site.y], [edgeX + 9, site.y]], ink, 1.5);
  ctx.shadowColor = INK.space;
  ctx.shadowBlur = 5;
  text(ctx, `INTAKE +${site.reward.fuel}`, edgeX + 14, site.y + 4,
    { size: 12, color: ink, tracking: 0.9, weight: 720 });
  ctx.restore();
}

// Surveyed-site overlays: the ice intake ring while its deposit lasts, the
// storm's danger circle, and the docking ring once Kestrel has departed.
function paintRanges(ctx, state, course) {
  ctx.save();
  ctx.setLineDash([3, 5]);
  ctx.lineWidth = 1.1;
  for (const site of SURVEY_SITES) {
    if (!state.charted.has(site.id)) continue;
    if (site.trait === 'ice' && !state.harvested.has(site.id)) paintIntake(ctx, site);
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

// The scan pulse: an expanding ring that reaches its target exactly when the
// answer lands, then keeps swelling while it fades.
function paintPulse(ctx, state) {
  if (!state.pulse) return;
  const { x, y, id, tick } = state.pulse;
  const age = state.tick - tick;
  const fade = Math.max(0, (age - SCAN.answerTicks) / (SCAN.durationTicks - SCAN.answerTicks));
  const reach = Math.max(17, distance(state.pulse, siteById(id)));
  const radius = age < SCAN.answerTicks
    ? (reach * age) / SCAN.answerTicks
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

function paintSiteLabel(ctx, site, surveyed, selected) {
  const nameStyle = { size: 16, face: SANS, weight: 730, align: 'center', color: selected ? INK.cyan : INK.white };
  const hue = surveyed && site.trait === 'garden' ? TRAITS.garden.color : site.hue;
  const classStyle = { size: 12, tracking: 0.7, align: 'center', color: surveyed ? hue : INK.muted };
  font(ctx, nameStyle);
  const nameWidth = ctx.measureText(site.name).width;
  const labelX = site.labelX + 5;
  ctx.save();
  ctx.shadowColor = '#070c1c';
  ctx.shadowBlur = 8;
  text(ctx, site.name, labelX, site.labelY, nameStyle);
  text(ctx, site.className, site.labelX, site.labelY + 17, classStyle);
  diamond(ctx, labelX - nameWidth / 2 - 9, site.labelY - 5.5, 3, hue, surveyed || site.type === 'station');
  ctx.restore();
}

// The velocity read as a dashed arrow ahead of the ship, with a short wake of
// fading dots astern so drift direction survives a still frame.
function paintDrift(ctx, ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(Math.atan2(ship.vy, ship.vx));
  const arrowLength = 30 + speed * 0.58;
  ctx.setLineDash([4, 3]);
  line(ctx, [[16, 0], [arrowLength, 0]], '#a0d9ffe0', 2.2);
  ctx.setLineDash([]);
  polygon(ctx, [[arrowLength - 9, -4.5], [arrowLength, 0], [arrowLength - 9, 4.5]], '#d8f5ff');
  for (let i = 0; i < 6; i += 1) {
    ctx.globalAlpha = 0.76 - i * 0.11;
    dot(ctx, -23 - i * 7, 0, 1.7 - i * 0.17, '#a0d9ff');
  }
  ctx.restore();
}

function paintFlame(ctx, burn, tick) {
  const flicker = 4 * Math.sin(tick * 0.7) + 2 * Math.cos(tick * 1.4);
  const tipX = -17 - burn * (26 + flicker);
  glow(ctx, -21, 0, 27, '#ff974aa7', '#ff8a5824');
  polygon(ctx, [[-11, -5], [tipX + 10, -6], [tipX, 0], [tipX + 10, 6], [-11, 5]], '#ed783aac');
  polygon(ctx, [[-11, -4], [tipX + 5, 0], [-11, 4]], '#ffb85d');
  polygon(ctx, [[-10, -2.5], [tipX + 13, 0], [-10, 2.5]], '#fff2ab');
  for (let i = 0; i < 5; i += 1) {
    const streak = (tick * 0.9 + i * 8) % 32;
    dot(ctx, -31 - streak, Math.sin(i * 2.4) * (3 + streak * 0.14), 1.35 - streak * 0.025, '#ffad677e');
  }
}

// The chart rectangles the site labels occupy: name line plus class line,
// measured with the same fonts paintSiteLabel draws them in. The ship's name
// tag is placed against these boxes so the two never print over each other.
function siteLabelBoxes(ctx) {
  const boxes = [];
  for (const site of SITES) {
    font(ctx, { size: 16, face: SANS, weight: 730 });
    const nameWidth = ctx.measureText(site.name).width;
    font(ctx, { size: 12, tracking: 0.7 });
    const classWidth = ctx.measureText(site.className).width + 8;
    const halfWidth = Math.max(nameWidth, classWidth) / 2 + 5;
    boxes.push({
      left: site.labelX - halfWidth,
      right: site.labelX + halfWidth + 5,
      top: site.labelY - 15,
      bottom: site.labelY + 24,
    });
  }
  boxes.push({ left: STAR.x - 62, right: STAR.x + 62, top: STAR.y + STAR.coronaRadius + 6, bottom: STAR.y + STAR.coronaRadius + 26 });
  return boxes;
}

function paintShip(ctx, ship, course, tick) {
  paintDrift(ctx, ship);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // A soft halo behind the hull so the ship reads at thumbnail scale.
  glow(ctx, 0, 0, 34, '#9fd8ff2e', '#9fd8ff08');
  ctx.rotate(ship.heading);
  ctx.scale(1.3, 1.3);
  if (ship.burn > 0) paintFlame(ctx, ship.burn, tick);
  const hullOutline = [[20, 0], [-14, -11], [-10, -4], [-15, -3], [-15, 3], [-10, 4], [-14, 11]];
  polygon(ctx, hullOutline, '#c4d8e5');
  polygon(ctx, [[20, 0], [-14, 11], [-8, 3], [-15, 3], [-5, 1]], '#7894b3');
  trace(ctx, hullOutline, true);
  ctx.strokeStyle = '#f3fbff';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  polygon(ctx, [[9, 0], [-3, -3.2], [-8, 0], [-3, 3.2]], '#36546c');
  line(ctx, [[-12, -2.5], [-12, 2.5]], INK.amber, 2);
  dot(ctx, -10, -7, 1.5, INK.cyan);
  dot(ctx, -10, 7, 1.5, INK.amber);
  ctx.restore();

  // The name tag's placement: the preferred side flips left when the chart's
  // right edge — or an eastward course — would crowd it, and the tag then
  // tries above/below on both sides until it clears every site label. A tag
  // printed over a site's name garbles both, so any clear slot wins over the
  // preferred one; if no slot is clear the tag is skipped for this frame
  // rather than printed illegibly.
  const nearRightEdge = ship.x > MAP.x + MAP.width - 100;
  const courseCrowds = course && course.x > ship.x && ship.x > MAP.x + 92 && distance(ship, course) < 160;
  const preferredLeft = nearRightEdge || courseCrowds;
  const tagStyle = { size: 13, weight: 750, tracking: 1 };
  font(ctx, tagStyle);
  const tagWidth = ctx.measureText('KESTREL').width + 8;
  const labelBoxes = siteLabelBoxes(ctx);
  const placements = [
    { side: preferredLeft ? 'left' : 'right', dy: -16 },
    { side: preferredLeft ? 'right' : 'left', dy: -16 },
    { side: preferredLeft ? 'left' : 'right', dy: 30 },
    { side: preferredLeft ? 'right' : 'left', dy: 30 },
  ];
  for (const place of placements) {
    const anchorX = ship.x + (place.side === 'left' ? -24 : 24);
    const baseline = ship.y + place.dy;
    const box = {
      left: place.side === 'left' ? anchorX - tagWidth : anchorX,
      right: place.side === 'left' ? anchorX : anchorX + tagWidth,
      top: baseline - 13,
      bottom: baseline + 4,
    };
    const collides = labelBoxes.some((other) => box.left < other.right && box.right > other.left
      && box.top < other.bottom && box.bottom > other.top);
    if (collides) continue;
    ctx.save();
    ctx.shadowColor = '#050b1c';
    ctx.shadowBlur = 7;
    text(ctx, 'KESTREL', anchorX, baseline, {
      ...tagStyle, align: place.side === 'left' ? 'right' : 'left', color: INK.amber,
    });
    ctx.restore();
    break;
  }
}

function paintMap(ctx, art, state, hovered, tick) {
  const course = siteById(state.courseId);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.width, MAP.height, 9);
  ctx.clip();
  ctx.drawImage(art, MAP.x, MAP.y, MAP.width, MAP.height);
  paintSignals(ctx, tick);
  const sectorStyle = { size: 12, tracking: 2.1, color: '#9aafd087' };
  text(ctx, 'INNER SYSTEM', 203, 199, sectorStyle);
  text(ctx, 'DEEP REACH', 899, 473, { ...sectorStyle, align: 'right' });
  if (course) paintCourse(ctx, state.ship, course, tick);
  paintPulse(ctx, state);
  paintRanges(ctx, state, course);
  if (hovered && hovered !== course && !state.debrief) paintReticle(ctx, hovered, '#b9c8e3a0');
  if (course) paintReticle(ctx, course, INK.cyan, true);
  for (const site of SITES) paintSiteLabel(ctx, site, state.charted.has(site.id), site === course);
  text(ctx, 'WAYFARER STAR', STAR.x, STAR.y + STAR.coronaRadius + 19,
    { size: 12, tracking: 1.6, align: 'center', color: '#d3b69e' });
  paintShip(ctx, state.ship, course, tick);
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.width, MAP.height, 9);
  ctx.strokeStyle = INK.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, 'WAYFARER SYSTEM', 46, 147, { size: 13, tracking: 1.9, weight: 700 });
  let statusLine = 'NO COURSE SET';
  if (state.debrief?.reason === 'docked') statusLine = 'DOCKED AT WAYFARER';
  else if (course) statusLine = `COURSE  ${course.name} / ${Math.round(distance(state.ship, course))} u`;
  text(ctx, statusLine, 46, 171, { size: 12, color: course ? INK.cyan : INK.muted });
  text(ctx, `${state.charted.size} / ${SURVEY_SITES.length} SURVEYED`, 902, 147,
    { size: 12, align: 'right', tracking: 1, color: INK.muted });
}

export function createRenderer(canvas, seed = 1) {
  const context = canvas.getContext('2d');
  const artCanvas = canvas.ownerDocument.createElement('canvas');
  const artContext = artCanvas.getContext('2d');
  const view = { x: 0, y: 0, scale: 1 };
  let bakedScale = 0;
  let bakedGarden;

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

  // Rebake only when the pixel density changes or Verdancy's charted state
  // flips (its oasis is part of the baked picture, not an overlay).
  function prepareArt(state) {
    const density = view.scale > 1.1 ? 2 : 1;
    const gardenCharted = state.charted.has('verdancy');
    if (density === bakedScale && gardenCharted === bakedGarden) return;
    bakedScale = density;
    bakedGarden = gardenCharted;
    if (artCanvas.width !== MAP.width * density || artCanvas.height !== MAP.height * density) {
      artCanvas.width = MAP.width * density;
      artCanvas.height = MAP.height * density;
    }
    artContext.setTransform(density, 0, 0, density, -MAP.x * density, -MAP.y * density);
    bakeMap(artContext, seed, gardenCharted);
  }

  function toLogical(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const x = ((clientX - bounds.left) * canvas.width / bounds.width - view.x) / view.scale;
    const y = ((clientY - bounds.top) * canvas.height / bounds.height - view.y) / view.scale;
    const inside = x >= 0 && x <= FRAME.width && y >= 0 && y <= FRAME.height;
    return inside ? { x, y } : null;
  }

  function draw(state, { pointer = null, offset = 0, tick = state.tick, paused = false } = {}) {
    prepareArt(state);
    const card = siteById(state.cardId);
    const pointerOnCard = card && contains(SITE_CARD, pointer);
    const hovered = contains(MAP, pointer) && !pointerOnCard ? siteAt(pointer) : null;
    const clickable = state.debrief
      ? contains(REPLAY_BUTTON, pointer)
      : contains(SCAN_BUTTON, pointer) || (card && contains(COURSE_BUTTON, pointer)) || hovered;
    canvas.style.cursor = clickable ? 'pointer' : 'default';

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = INK.space;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(context, state);
    paintMap(context, artCanvas, state, hovered, tick);
    drawLog(context, state, offset);
    drawControls(context, state, state.debrief ? null : pointer);
    if (paused && !state.debrief) drawPaused(context, state);
    if (state.debrief) {
      drawDebrief(context, state, pointer);
    } else {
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
