// config.js — every fixed number in Kestrel Drift lives here: the frame and
// panel geometry the renderer lays out against, the mission clock, and the
// flight / fuel / scan tuning. Modules import what they need and keep no
// private copies, so balancing the game means editing this one table.

// Logical frame the whole console is composed in; the renderer letterboxes
// it into whatever window the browser gives it.
export const FRAME = { width: 1280, height: 800 };
export const MAP = { x: 24, y: 116, width: 900, height: 584, inset: 23 };
export const LOG = { x: 944, y: 116, width: 312, height: 660, visible: 9 };
export const SITE_CARD = { x: 39, y: 522, width: 228, height: 153 };
export const COURSE_BUTTON = { x: 54, y: 636, width: 198, height: 31 };
export const SCAN_BUTTON = { x: 716, y: 725, width: 196, height: 39 };
export const REPLAY_BUTTON = { x: 287, y: 503, width: 374, height: 46 };

// The simulation runs at a fixed 60 ticks per second; three seconds of
// flight make one sol, and the expedition is graded at Sol 30.
export const TICKS_PER_SECOND = 60;
export const STEP = 1 / TICKS_PER_SECOND;
export const TICKS_PER_SOL = 3 * TICKS_PER_SECOND;
export const SOL_LIMIT = 30;
export const SURVEY_BANNER_TICKS = 3 * TICKS_PER_SECOND;

// The Wayfarer Star: its pull bends every coast, and its corona — the dashed
// ring at coronaRadius — is a hard shell that costs hull to touch.
export const STAR = {
  x: 468, y: 425, radius: 60, pull: 280000, softening: 103,
  coronaRadius: 82, coronaDamage: 12, coronaKick: 34,
};

// Flight model: thrust is gentle against a high top speed, and both chart
// edges and the corona return only part of the incoming velocity.
export const FLIGHT = {
  thrust: 66,
  maxSpeed: 105,
  rebound: 0.42,
  departureRadius: 83,
  dockingRadius: 34,
};

// Fuel is spent by thrust alone; the only refill in the system is Rime's
// ice, collected by flying through its intake ring.
export const FUEL = { capacity: 100, burnPerSecond: 6, warning: 25, intakeRadius: 53 };

// The scanner answers after a fixed travel time and its ring outlives the
// answer briefly; storms bite inside their radius and rearm further out.
export const SCAN = { range: 122, answerTicks: 30, durationTicks: 78 };
export const STORM = { radius: 69, rearmRadius: 82 };

export function solAt(tick) {
  return Math.floor(tick / TICKS_PER_SOL);
}
