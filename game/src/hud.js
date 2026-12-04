// hud.js — everything that is not the chart itself: the instrument row along
// the top, the ship's log panel, the site card, the discovery banner, the
// control strip and the end-of-mission debrief plaque. All panels share the
// geometry constants from config.js; this module only decides how they read.

import { box, diamond, INK, line, SANS, text, wrap } from './canvas.js';
import {
  COURSE_BUTTON, FUEL, LOG, MAP, REPLAY_BUTTON, SCAN, SCAN_BUTTON, SITE_CARD, SOL_LIMIT,
  SURVEY_BANNER_TICKS, TICKS_PER_SOL, solAt,
} from './config.js';
import { TRAITS, surveyYield } from './discoveries.js';
import { contains } from './input.js';
import { scanInFlight } from './scan.js';
import { distance, siteById, SURVEY_SITES } from './starmap.js';

const ROW_HEIGHT = 59;
// Log kind -> [label, ink]. The kind strings are written by log.js entries.
const KIND_STYLE = {
  flight: ['FLIGHT', INK.muted],
  discovery: ['DISCOVERY', INK.violet],
  refuel: ['REFUEL', INK.green],
  warning: ['WARNING', INK.amber],
};

function meter(ctx, x, y, width, height, fraction, color) {
  box(ctx, x, y, width, height, '#3c303e', null, height / 2);
  if (fraction > 0) box(ctx, x, y, width * Math.min(1, fraction), height, color, null, height / 2);
}

export function drawHud(ctx, state) {
  const { fuel, data, salvage, science, hull } = state.inventory;
  const sol = solAt(state.tick);
  const solFraction = Math.min(1, state.tick / (SOL_LIMIT * TICKS_PER_SOL));
  const late = solFraction >= 0.8;

  // Wordmark, two-tone like the ship's own livery.
  const wordmark = { size: 35, face: SANS, weight: 830, tracking: 1.4 };
  text(ctx, 'KESTREL', 24, 65, wordmark);
  text(ctx, 'DRIFT', 36 + ctx.measureText('KESTREL').width, 65, { ...wordmark, color: INK.amber });
  text(ctx, 'WAYFARER SURVEY EXPEDITION', 25, 89, { size: 11, tracking: 1.9, color: INK.muted });

  // The six instrument cells. FUEL and SOLS carry meters; SOLS turns amber
  // once four fifths of the mission clock are gone.
  const fuelInk = fuel <= FUEL.warning ? INK.red : INK.amber;
  const cells = [
    { x: 360, w: 186, label: 'FUEL', value: `${Math.round(fuel)}`, ink: fuelInk, fill: fuel / FUEL.capacity, bar: 9 },
    { x: 556, w: 132, label: 'DATA', value: `${data}`, ink: INK.cyan },
    { x: 698, w: 132, label: 'SALVAGE', value: `${salvage}`, ink: INK.violet },
    { x: 840, w: 132, label: 'SCIENCE', value: `${science}`, ink: INK.green },
    { x: 982, w: 132, label: 'HULL', value: `${hull}%`, ink: hull > 40 ? INK.white : INK.red },
    {
      x: 1124, w: 132, label: 'SOLS', value: String(sol).padStart(2, '0'), ink: late ? INK.amber : INK.white,
      suffix: ` / ${SOL_LIMIT}`, fill: solFraction, bar: 3, alert: late,
    },
  ];
  for (const cell of cells) {
    const labelInk = cell.alert ? INK.amber : INK.muted;
    box(ctx, cell.x, 24, cell.w, 75, cell.alert ? '#242031' : INK.panel, cell.alert ? '#705541' : INK.border);
    text(ctx, cell.label, cell.x + 14, 45, { size: 11, color: labelInk, tracking: 1.4, weight: 700 });
    text(ctx, cell.value, cell.x + 13, 74, { size: 25, color: cell.ink, weight: 750 });
    if (cell.suffix) text(ctx, cell.suffix, cell.x + 47, 73, { size: 13, color: labelInk });
    if (cell.bar) meter(ctx, cell.x + 14, 87 - cell.bar / 2, cell.w - 28, cell.bar, cell.fill, cell.ink);
  }
}

export function drawLog(ctx, state, offset) {
  const { x, y, width, height } = LOG;
  box(ctx, x, y, width, height, INK.panel, INK.border, 9);
  text(ctx, "SHIP'S LOG", x + 20, y + 36, { size: 23, face: SANS, weight: 760, tracking: 1 });
  text(ctx, 'SOL', x + 20, y + 59, { size: 10, tracking: 1.5, color: INK.faint });
  text(ctx, 'FLIGHT RECORD', x + 74, y + 59, { size: 10, tracking: 1.5, color: INK.faint });
  line(ctx, [[x + 17, y + 69], [x + width - 17, y + 69]], INK.border);

  const bodyStyle = { size: 14, face: SANS, color: INK.white };
  state.log.slice(offset, offset + LOG.visible).forEach((entry, index) => {
    const rowTop = y + 76 + index * ROW_HEIGHT;
    const isNewest = offset + index === 0;
    // Unknown kinds (a future log writer, a restored save) fall back to the
    // plain flight styling instead of breaking the whole panel.
    const [kindLabel, kindInk] = KIND_STYLE[entry.kind] ?? KIND_STYLE.flight;
    if (isNewest) {
      // The freshest entry sits on a raised plate with a kind-coloured spine.
      box(ctx, x + 11, rowTop, width - 22, ROW_HEIGHT - 2, '#24334f', '#405878', 5);
      box(ctx, x + 11, rowTop + 3, 2.5, ROW_HEIGHT - 8, kindInk, null, 1);
    } else {
      line(ctx, [[x + 18, rowTop + ROW_HEIGHT - 2], [x + width - 18, rowTop + ROW_HEIGHT - 2]], INK.line);
    }
    text(ctx, String(entry.sol).padStart(2, '0'), x + 20, rowTop + 27, { size: 15, weight: 650, color: INK.muted });
    diamond(ctx, x + 58, rowTop + 13, 2.5, kindInk, isNewest);
    text(ctx, kindLabel, x + 74, rowTop + 17, { size: 10, color: kindInk, weight: 700, tracking: 1.05 });
    wrap(ctx, entry.text, width - 97, bodyStyle)
      .forEach((rowText, rowIndex) => text(ctx, rowText, x + 74, rowTop + 34 + rowIndex * 16, bodyStyle));
  });

  const total = state.log.length;
  const footer = total > LOG.visible
    ? `${total} entries · scroll to review`
    : `${total} ${total === 1 ? 'entry' : 'entries'}`;
  text(ctx, footer, x + 20, y + height - 20, { size: 11, color: INK.muted });
  if (total > LOG.visible) {
    const trackHeight = LOG.visible * ROW_HEIGHT - 4;
    const thumbHeight = (trackHeight * LOG.visible) / total;
    const thumbTop = y + 76 + (trackHeight * offset) / total;
    box(ctx, x + width - 8, thumbTop, 2, thumbHeight, '#667fa8', null, 1);
  }
}

// Shared button look for the card, the scan key and the debrief replay key.
function paintButton(ctx, rect, label, pointer, ink, align = 'center') {
  const hovered = contains(rect, pointer);
  box(ctx, rect.x, rect.y, rect.width, rect.height, hovered ? '#31445d' : '#1a2940', hovered ? ink : '#46597a', 5);
  text(ctx, label, align === 'left' ? rect.x + 12 : rect.x + rect.width / 2, rect.y + rect.height / 2 + 5,
    { size: 13, color: ink, align, tracking: 0.3, weight: 660 });
}

export function drawCard(ctx, state, site, pointer) {
  const { x, y, width, height } = SITE_CARD;
  const surveyed = state.charted.has(site.id);
  const trait = surveyed ? TRAITS[site.trait] : null;
  box(ctx, x, y, width, height, '#10192bf5', trait ? `${trait.color}88` : INK.border, 8);
  text(ctx, site.name, x + 15, y + 27, { size: 19, face: SANS, weight: 740 });
  diamond(ctx, x + width - 18, y + 21, 4, trait ? trait.color : site.hue, surveyed);

  // Three states read differently: home station, a known trait, or a blank
  // on the chart (with scan progress / range guidance while unsurveyed).
  let headline;
  let detail;
  if (site.type === 'station') {
    headline = site.className;
    detail = 'Return here to file your survey.';
  } else if (trait) {
    const reward = surveyYield(site).replaceAll('  ·  ', ' · ');
    headline = reward ? `${trait.title} — ${reward}` : trait.title;
    detail = state.harvested.has(site.id) ? 'Fuel ice collected.' : site.description;
  } else {
    const range = distance(state.ship, site);
    headline = state.pulse?.id === site.id ? 'SCAN IN PROGRESS' : 'UNSURVEYED';
    detail = range > SCAN.range
      ? `${Math.round(range)} u away · scanner range ${SCAN.range} u.`
      : 'In range. Press Space or click Scan.';
  }
  const headlineStyle = { size: 12, weight: 700, color: trait?.color ?? INK.cyan };
  const headlineRows = wrap(ctx, headline, width - 30, headlineStyle);
  headlineRows.forEach((rowText, index) => text(ctx, rowText, x + 15, y + 50 + index * 15, headlineStyle));
  const detailStyle = { size: 13, face: SANS, color: INK.muted };
  wrap(ctx, detail, width - 30, detailStyle).forEach((rowText, index) => {
    text(ctx, rowText, x + 15, y + 51 + headlineRows.length * 15 + index * 16, detailStyle);
  });

  paintButton(ctx, COURSE_BUTTON, 'Set course', pointer, INK.cyan, 'left');
  const marker = site.id === state.courseId ? '✓' : '↗';
  text(ctx, marker, COURSE_BUTTON.x + COURSE_BUTTON.width - 17, COURSE_BUTTON.y + 20,
    { size: 14, color: INK.cyan, align: 'center' });
}

// The discovery banner: a trait-coloured plate that lands the moment a scan
// answers, for every non-empty trait, and fades after SURVEY_BANNER_TICKS.
export function drawBanner(ctx, state) {
  const discovery = state.discovery;
  if (!discovery || state.tick - discovery.tick > SURVEY_BANNER_TICKS) return;
  const site = siteById(discovery.id);
  if (site.trait === 'empty') return;
  const { title, color } = TRAITS[site.trait];
  const [mainYield, bonusYield] = surveyYield(site).split('  ·  ');
  box(ctx, 637, 162, 265, 65, '#111b2ef5', `${color}b0`, 6);
  diamond(ctx, 660, 194, 8, color);
  diamond(ctx, 660, 194, 3, color, true);
  text(ctx, `${title} DISCOVERED`, 680, 183, { size: 12, tracking: 1.1, weight: 700, color });
  text(ctx, mainYield, 680, 210, { size: 23, weight: 780, color });
  if (bonusYield) text(ctx, bonusYield, 889, 210, { size: 13, align: 'right', weight: 700, color });
}

// The pause plate: drawn only while the shell holds the simulation, never
// in the screenshot scenes. The mission clock, the drift and the scan pulse
// all freeze with it — pausing is a true hold, not a slow-down. The plate
// restates where the expedition stands, so resuming is a decision made with
// the fuel and the clock in view, not from memory.
export function drawPaused(ctx, state) {
  box(ctx, MAP.x + 1, MAP.y + 1, MAP.width - 2, MAP.height - 2, '#070b1a26', null, 9);
  const plate = { x: 349, y: 340, width: 250, height: 120 };
  ctx.save();
  ctx.shadowColor = '#02040dea';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  box(ctx, plate.x, plate.y, plate.width, plate.height, '#121a2efa', INK.border, 10);
  ctx.restore();
  const centreX = plate.x + plate.width / 2;
  text(ctx, 'PAUSED', centreX, plate.y + 40,
    { size: 21, face: SANS, weight: 800, tracking: 2.4, align: 'center', color: INK.white });
  const standing = `SOL ${solAt(state.tick)} / ${SOL_LIMIT} · FUEL ${Math.round(state.inventory.fuel)} · ${state.charted.size} / ${SURVEY_SITES.length} SURVEYED`;
  text(ctx, standing, centreX, plate.y + 66,
    { size: 11.5, align: 'center', tracking: 0.6, color: INK.cyan });
  text(ctx, 'Press P to resume', centreX, plate.y + 92,
    { size: 12.5, face: SANS, align: 'center', color: INK.muted });
}

export function drawControls(ctx, state, pointer) {
  box(ctx, MAP.x, 712, MAP.width, 64, INK.panel, INK.border, 9);
  const keyCap = (rect, label, size = 11) => {
    box(ctx, rect[0], rect[1], rect[2], rect[3], '#202b43', '#3a4a66', 4);
    text(ctx, label, rect[0] + rect[2] / 2, 748, { size, align: 'center', weight: 700 });
  };
  keyCap([39, 732, 50, 23], 'WASD');
  keyCap([94, 732, 69, 23], '↑ ← ↓ →', 12);
  text(ctx, 'Thrust / counter-thrust', 175, 748, { size: 13, face: SANS, color: INK.muted });
  line(ctx, [[342, 731], [342, 755]], INK.border);
  text(ctx, 'Click site', 359, 748, { size: 12, weight: 650 });
  text(ctx, 'Mark course', 442, 748, { size: 13, face: SANS, color: INK.muted });
  line(ctx, [[537, 731], [537, 755]], INK.border);
  const driftSpeed = Math.round(Math.hypot(state.ship.vx, state.ship.vy));
  text(ctx, 'DRIFT', 553, 748, { size: 11, color: INK.muted, tracking: 0.8 });
  text(ctx, `${driftSpeed} u/s`, 602, 748, { size: 13, color: INK.cyan, weight: 650 });

  // The scan key mirrors the scanner's real state, including the brief
  // "Already surveyed" notice after a redundant scan attempt.
  let scanLabel = 'SPACE  /  SCAN';
  if (scanInFlight(state)) scanLabel = 'PULSE IN FLIGHT';
  if (state.tick < state.scanNoticeUntil) scanLabel = 'Already surveyed';
  paintButton(ctx, SCAN_BUTTON, scanLabel, pointer, INK.cyan);
}

export function drawDebrief(ctx, state, pointer) {
  const { debrief, inventory } = state;
  const plaque = { x: 261, y: 239, width: 426, height: 329 };
  const headingByReason = {
    docked: 'Docked at Wayfarer',
    expired: 'Sol limit reached',
    lost: inventory.hull === 0 ? 'Hull failed' : 'Fuel exhausted',
  };
  const outcomeByReason = {
    docked: [`Full survey credit · ${debrief.penalty} penalty`, INK.green],
    expired: [`Expiry penalty · −${debrief.penalty}`, INK.amber],
    lost: [`Cargo loss · −${debrief.penalty}`, INK.red],
  };

  // Dim the living chart, then float the plaque on a soft shadow.
  box(ctx, MAP.x + 1, MAP.y + 1, MAP.width - 2, MAP.height - 2, '#070b1a26', null, 9);
  ctx.save();
  ctx.shadowColor = '#02040dea';
  ctx.shadowBlur = 27;
  ctx.shadowOffsetY = 8;
  box(ctx, plaque.x, plaque.y, plaque.width, plaque.height, '#121a2efa', '#cfaa7b', 12);
  ctx.restore();

  const { x, y, width } = plaque;
  text(ctx, 'MISSION DEBRIEF', x + 26, y + 39, { size: 12, weight: 700, tracking: 2, color: INK.amber });
  text(ctx, headingByReason[debrief.reason], x + 26, y + 76, { size: 25, face: SANS, weight: 800 });
  text(ctx, `SOL ${debrief.time}`, x + 26, y + 103, { size: 13, weight: 700, tracking: 1.1, color: INK.muted });
  box(ctx, x + 326, y + 26, 74, 87, '#30293a', '#a68765', 8);
  text(ctx, 'GRADE', x + 363, y + 46, { size: 10, tracking: 1.2, color: INK.amber, align: 'center' });
  text(ctx, debrief.grade, x + 363, y + 94, { size: 49, weight: 830, color: INK.amber, align: 'center' });

  const tallies = [
    ['DATA', inventory.data, INK.cyan],
    ['SALVAGE', inventory.salvage, INK.violet],
    ['SCIENCE', inventory.science, INK.green],
  ];
  tallies.forEach(([label, value, ink], index) => {
    const cellX = x + 26 + index * 126;
    box(ctx, cellX, y + 132, 122, 70, '#1c2841', '#354465', 5);
    text(ctx, label, cellX + 12, y + 153, { size: 10, weight: 700, tracking: 1.15, color: INK.muted });
    text(ctx, String(value), cellX + 12, y + 185, { size: 24, weight: 750, color: ink });
  });
  text(ctx, `SCORE  ${debrief.score}`, x + 26, y + 237, { size: 19, weight: 720, color: INK.amber });
  text(ctx, `−${debrief.time} SOLS`, x + width - 26, y + 236,
    { size: 12, align: 'right', color: INK.muted, tracking: 1 });
  const [outcomeText, outcomeInk] = outcomeByReason[debrief.reason];
  text(ctx, outcomeText, x + 26, y + 255, { size: 12, color: outcomeInk, weight: 650 });
  paintButton(ctx, REPLAY_BUTTON, 'Press Enter — fly again', pointer, INK.amber);
}
