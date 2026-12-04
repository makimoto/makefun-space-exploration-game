import { box, diamond, INK, line, SANS, text, wrap } from './canvas.js';
import {
  COURSE_BUTTON, FUEL, LOG, MAP, REPLAY_BUTTON, SCAN, SCAN_BUTTON, SITE_CARD, SOL_LIMIT,
  SURVEY_BANNER_TICKS, TICKS_PER_SOL, solAt,
} from './config.js';
import { TRAITS, surveyYield } from './discoveries.js';
import { contains } from './input.js';
import { scanInFlight } from './scan.js';
import { distance, siteById } from './starmap.js';

const LOG_ROW = 59;
const LOG_KINDS = {
  flight: ['FLIGHT', INK.muted], discovery: ['DISCOVERY', INK.violet],
  refuel: ['REFUEL', INK.green], warning: ['WARNING', INK.amber],
};

export function drawHud(ctx, state) {
  const { fuel, data, salvage, science, hull } = state.inventory;
  const sol = solAt(state.tick);
  const solProgress = Math.min(1, state.tick / (SOL_LIMIT * TICKS_PER_SOL));
  const late = solProgress >= 0.8;
  const title = { size: 35, face: SANS, weight: 830, tracking: 1.4 };
  text(ctx, 'KESTREL', 24, 65, title);
  const titleWidth = ctx.measureText('KESTREL').width;
  text(ctx, 'DRIFT', 36 + titleWidth, 65, { ...title, color: INK.amber });
  text(ctx, 'WAYFARER SURVEY EXPEDITION', 25, 89, { size: 11, tracking: 1.9, color: INK.muted });

  const fuelColor = fuel <= FUEL.warning ? INK.red : INK.amber;
  const stats = [
    { x: 360, width: 186, label: 'FUEL', value: Math.round(fuel), color: fuelColor,
      fill: fuel / FUEL.capacity, barHeight: 9 },
    { x: 556, width: 132, label: 'DATA', value: data, color: INK.cyan },
    { x: 698, width: 132, label: 'SALVAGE', value: salvage, color: INK.violet },
    { x: 840, width: 132, label: 'SCIENCE', value: science, color: INK.green },
    { x: 982, width: 132, label: 'HULL', value: `${hull}%`, color: hull > 40 ? INK.white : INK.red },
    { x: 1124, width: 132, label: 'SOLS', value: String(sol).padStart(2, '0'),
      color: late ? INK.amber : INK.white, suffix: ` / ${SOL_LIMIT}`, fill: solProgress, barHeight: 3, alert: late },
  ];
  for (const { x, width, label, value, color, suffix, fill, barHeight, alert } of stats) {
    const labelColor = alert ? INK.amber : INK.muted;
    box(ctx, x, 24, width, 75, alert ? '#242031' : INK.panel, alert ? '#705541' : INK.border);
    text(ctx, label, x + 14, 45, { size: 11, color: labelColor, tracking: 1.4, weight: 700 });
    text(ctx, `${value}`, x + 13, 74, { size: 25, color, weight: 750 });
    if (suffix) text(ctx, suffix, x + 47, 73, { size: 13, color: labelColor });
    if (barHeight) {
      const track = width - 28;
      const top = 87 - barHeight / 2;
      box(ctx, x + 14, top, track, barHeight, '#3c303e', null, barHeight / 2);
      if (fill > 0) box(ctx, x + 14, top, track * fill, barHeight, color, null, barHeight / 2);
    }
  }
}

export function drawLog(ctx, state, offset) {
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

export function drawCard(ctx, state, site, pointer) {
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

export function drawBanner(ctx, state) {
  const discovery = state.discovery;
  if (!discovery || state.tick - discovery.tick > SURVEY_BANNER_TICKS) return;
  const site = siteById(discovery.id);
  if (site.trait === 'empty') return;
  const { title, color } = TRAITS[site.trait];
  const [yieldLine, extraYield] = surveyYield(site).split('  ·  ');
  box(ctx, 637, 162, 265, 65, '#111b2ef5', `${color}b0`, 6);
  diamond(ctx, 660, 194, 8, color);
  diamond(ctx, 660, 194, 3, color, true);
  text(ctx, `${title} DISCOVERED`, 680, 183, { size: 12, tracking: 1.1, weight: 700, color });
  text(ctx, yieldLine, 680, 210, { size: 23, weight: 780, color });
  if (extraYield) text(ctx, extraYield, 889, 210, { size: 13, align: 'right', weight: 700, color });
}

export function drawControls(ctx, state, pointer) {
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
  let scanLabel = 'SPACE  /  SCAN';
  if (scanInFlight(state)) scanLabel = 'PULSE IN FLIGHT';
  if (state.tick < state.scanNoticeUntil) scanLabel = 'Already surveyed';
  drawButton(ctx, SCAN_BUTTON, scanLabel, pointer, INK.cyan);
}

export function drawDebrief(ctx, state, pointer) {
  const { debrief, inventory } = state;
  const x = 261;
  const y = 239;
  const width = 426;
  const height = 329;
  const subtitles = {
    docked: 'Docked at Wayfarer', expired: 'Sol limit reached',
    lost: inventory.hull === 0 ? 'Hull failed' : 'Fuel exhausted',
  };
  const outcomes = {
    docked: [`Full survey credit · ${debrief.penalty} penalty`, INK.green],
    expired: [`Expiry penalty · −${debrief.penalty}`, INK.amber],
    lost: [`Cargo loss · −${debrief.penalty}`, INK.red],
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
  const [outcome, color] = outcomes[debrief.reason];
  text(ctx, outcome, x + 26, y + 255, { size: 12, color, weight: 650 });
  drawButton(ctx, REPLAY_BUTTON, 'Press Enter — fly again', pointer, INK.amber);
}
