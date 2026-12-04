// scan.js — the survey pulse: choosing a target, firing, and the tick the
// answer comes back. A scan is a commitment: one pulse at a time, a fixed
// travel time, and the discovery lands exactly when the ring reaches its
// site. Charted sites are never valid targets — asking again is answered
// immediately, without a pulse or a log row.

import { SCAN } from './config.js';
import { discover } from './discoveries.js';
import { distance, siteById, SURVEY_SITES } from './starmap.js';

// Target priority: the explicit aim, then the plotted course if it is in
// range, then the nearest uncharted body in range, then the nearest body,
// then whatever the course says.
export function scanTarget(state, aimId) {
  const aim = siteById(aimId);
  if (aim?.trait) return aim;

  const course = siteById(state.courseId);
  if (course?.trait && distance(state.ship, course) <= SCAN.range) return course;

  let nearest = null;
  let nearestRange = Infinity;
  let nearestUncharted = null;
  let nearestUnchartedRange = Infinity;
  for (const site of SURVEY_SITES) {
    const range = distance(state.ship, site);
    if (range < nearestRange) {
      nearest = site;
      nearestRange = range;
    }
    if (!state.charted.has(site.id) && range < nearestUnchartedRange) {
      nearestUncharted = site;
      nearestUnchartedRange = range;
    }
  }
  if (nearestUnchartedRange <= SCAN.range) return nearestUncharted;
  if (nearestRange <= SCAN.range) return nearest;
  return course?.trait ? course : nearest;
}

export function scanInFlight(state) {
  return state.pulse !== null && state.tick - state.pulse.tick < SCAN.answerTicks;
}

export function fireScan(state, aimId) {
  const target = scanTarget(state, aimId);
  const alreadyCharted = state.charted.has(target.id);
  if (!alreadyCharted && scanInFlight(state)) return { status: 'busy', target };
  state.cardId = target.id;
  if (alreadyCharted) return { status: 'surveyed', target };
  if (distance(state.ship, target) > SCAN.range) return { status: 'range', target };
  state.pulse = { id: target.id, tick: state.tick, x: state.ship.x, y: state.ship.y };
  return { status: 'fired', target };
}

// Advance the pulse one tick; returns the discovered site on the exact tick
// its answer lands, and clears the pulse when its ring has fully faded.
export function advanceScan(state) {
  if (!state.pulse) return null;
  const age = state.tick - state.pulse.tick;
  if (age >= SCAN.durationTicks) {
    state.pulse = null;
    return null;
  }
  if (age !== SCAN.answerTicks) return null;
  const target = siteById(state.pulse.id);
  return discover(state, target) ? target : null;
}
