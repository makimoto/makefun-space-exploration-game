export const FRAME = { width: 1280, height: 800 };
export const MAP = { x: 24, y: 116, width: 900, height: 584, inset: 23 };
export const LOG = { x: 944, y: 116, width: 312, height: 660, visible: 9 };
export const SCAN_BUTTON = { x: 716, y: 725, width: 196, height: 39 };
export const SITE_CARD = { x: 39, y: 522, width: 228, height: 153 };
export const COURSE_BUTTON = { x: 54, y: 636, width: 198, height: 31 };
export const REPLAY_BUTTON = { x: 287, y: 503, width: 374, height: 46 };

export const TICKS_PER_SECOND = 60;
export const STEP = 1 / TICKS_PER_SECOND;
export const TICKS_PER_SOL = 3 * TICKS_PER_SECOND;
export const SOL_LIMIT = 30;
export const SURVEY_BANNER_TICKS = 3 * TICKS_PER_SECOND;

export const STAR = {
  x: 468, y: 425, radius: 60, pull: 280000, softening: 103,
  coronaRadius: 82, coronaDamage: 12, coronaKick: 34,
};
export const FLIGHT = {
  thrust: 66,
  maxSpeed: 105,
  rebound: 0.42,
  departureRadius: 83,
  dockingRadius: 34,
};
export const FUEL = { capacity: 100, burnPerSecond: 6, warning: 25, intakeRadius: 53 };
export const SCAN = { range: 122, answerTicks: 30, durationTicks: 78 };
export const STORM = { radius: 69, rearmRadius: 82 };

export function solAt(tick) {
  return Math.floor(tick / TICKS_PER_SOL);
}
