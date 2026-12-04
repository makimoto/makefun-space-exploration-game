import { SCAN } from './config.js';
import { discover } from './discoveries.js';
import { record } from './log.js';
import { distance, siteById, SURVEY_SITES } from './starmap.js';

export function scanTarget(state, aimId) {
  const aim = siteById(aimId);
  if (aim?.trait) return aim;

  const course = siteById(state.courseId);
  if (course?.trait && distance(state.ship, course) <= SCAN.range) return course;

  let nearest = null;
  let uncharted = null;
  let nearestRange = Infinity;
  let unchartedRange = Infinity;
  for (const site of SURVEY_SITES) {
    const range = distance(state.ship, site);
    if (range < nearestRange) {
      nearest = site;
      nearestRange = range;
    }
    if (!state.charted.has(site.id) && range < unchartedRange) {
      uncharted = site;
      unchartedRange = range;
    }
  }
  if (unchartedRange <= SCAN.range) return uncharted;
  if (nearestRange <= SCAN.range) return nearest;
  return course?.trait ? course : nearest;
}

export function fireScan(state, aimId) {
  if (state.pulse) return 'busy';
  const target = scanTarget(state, aimId);
  if (distance(state.ship, target) > SCAN.range) {
    state.cardId = target.id;
    return target;
  }
  state.pulse = { id: target.id, tick: state.tick, x: state.ship.x, y: state.ship.y };
  state.cardId = target.id;
  record(state, 'scan', `Pulse sent toward ${target.name}.`);
  return 'fired';
}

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
