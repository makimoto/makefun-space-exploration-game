// main.js — mission control and the browser shell.
// createMission() holds the whole game as a pure, fixed-step simulation: it
// can be driven by the live input loop below, or replayed tick by tick by
// shots.js to freeze the screenshot scenes. The shell (startGame) only
// translates between the mission and the page: keys, clicks, the clock.

import { createAudio } from './audio.js';
import {
  COURSE_BUTTON, FLIGHT, FUEL, LOG, REPLAY_BUTTON, SCAN, SCAN_BUTTON, SITE_CARD,
  SOL_LIMIT, STAR, STEP, STORM, TICKS_PER_SECOND, TICKS_PER_SOL,
} from './config.js';
import { collectIce, drawFuel } from './fuel.js';
import { contains, createInput } from './input.js';
import { createInventory, debriefFor } from './inventory.js';
import { createLog, record } from './log.js';
import { createRenderer } from './render.js';
import { advanceScan, fireScan } from './scan.js';
import { advanceShip, createShip } from './ship.js';
import { stageShot } from './shots.js';
import { distance, HOME, siteAt, siteById, SURVEY_SITES } from './starmap.js';

const ICE_SITES = SURVEY_SITES.filter((site) => site.trait === 'ice');
const STORM_SITES = SURVEY_SITES.filter((site) => site.trait === 'storm');
const NO_THRUST = { x: 0, y: 0 };

export function createMission(emit = () => {}) {
  let state;
  let lastWarningAt;

  function reset() {
    state = {
      tick: 0,
      active: false,
      departed: false,
      debrief: null,
      ship: createShip(),
      inventory: createInventory(),
      log: createLog(),
      charted: new Set(),
      harvested: new Set(),
      storms: new Set(),
      courseId: null,
      cardId: null,
      pulse: null,
      discovery: null,
      scanNoticeUntil: 0,
    };
    lastWarningAt = new Map();
  }

  // Every notable event goes to the ship's log and out to the shell (status
  // line + audio cue) through the same door.
  function report(kind, message) {
    record(state, kind, message);
    emit(kind, message);
  }

  // Repeatable warnings are throttled to one per second per key, so brushing
  // a boundary cannot flood the log.
  function warnThrottled(key, message) {
    const previous = lastWarningAt.get(key) ?? -Infinity;
    if (state.tick - previous < TICKS_PER_SECOND) return;
    lastWarningAt.set(key, state.tick);
    report('warning', message);
  }

  function conclude(reason, message) {
    state.ship.burn = 0;
    if (reason === 'docked') {
      state.ship.vx = 0;
      state.ship.vy = 0;
    }
    state.debrief = debriefFor(state, reason);
    report(reason === 'lost' ? 'warning' : 'flight', message);
    emit('debrief', `Expedition grade ${state.debrief.grade}. Score ${state.debrief.score}. Press Enter to fly again.`);
  }

  function setCourse(id, { openCard = true } = {}) {
    if (state.debrief || !siteById(id)) return;
    state.courseId = id;
    if (openCard) state.cardId = id;
    state.scanNoticeUntil = 0;
  }

  function scan(aimId) {
    if (state.debrief) return;
    if (!state.active) {
      warnThrottled('docked', 'Thrust to launch Kestrel first.');
      return;
    }
    const outcome = fireScan(state, aimId);
    state.scanNoticeUntil = 0;
    if (outcome.status === 'fired') emit('scan', `Pulse sent toward ${outcome.target.name}.`);
    if (outcome.status === 'range') {
      warnThrottled(`range-${outcome.target.id}`, `${outcome.target.name} is outside scan range.`);
    }
    if (outcome.status === 'surveyed') {
      state.scanNoticeUntil = state.tick + 2 * TICKS_PER_SECOND;
      emit('status', 'Already surveyed.');
    }
  }

  // Site proximity effects, checked once per tick after movement: fuel-ice
  // intake, and the ash storm's hull bite (once per approach, rearming only
  // after Kestrel leaves its wider rearm radius).
  function applySiteEffects() {
    for (const site of ICE_SITES) {
      const gained = collectIce(state, site);
      if (gained) report('refuel', `${site.name} intake · +${Math.round(gained)} fuel`);
    }
    for (const site of STORM_SITES) {
      const range = distance(state.ship, site);
      if (range > STORM.rearmRadius) state.storms.delete(site.id);
      if (range > STORM.radius || state.storms.has(site.id)) continue;
      state.storms.add(site.id);
      state.inventory.hull = Math.max(0, state.inventory.hull - site.reward.hull);
      report('warning', `${site.name} ash storm · −${site.reward.hull}% hull`);
    }
  }

  function advance(direction = NO_THRUST) {
    if (state.debrief) return;
    const thrusting = direction.x !== 0 || direction.y !== 0;
    if (!state.active) {
      if (!thrusting) return;
      state.active = true;
      report('flight', 'Kestrel cleared Wayfarer Dock.');
    }

    state.tick += 1;
    const fuelBefore = state.inventory.fuel;
    const throttle = thrusting ? drawFuel(state.inventory) : 0;
    const contact = advanceShip(state.ship, direction, throttle);
    if (contact.hitBoundary) warnThrottled('chart', 'Chart limit · drift deflected.');
    if (contact.hitCorona) {
      state.inventory.hull = Math.max(0, state.inventory.hull - STAR.coronaDamage);
      report('warning', `Wayfarer Star corona · −${STAR.coronaDamage}% hull · deflected outward.`);
    }
    if (fuelBefore > FUEL.warning && state.inventory.fuel <= FUEL.warning) {
      report('warning', `Fuel below ${FUEL.warning} · conserve thrust.`);
    }

    if (advanceScan(state)) emit('discovery', state.log[0].text);
    applySiteEffects();

    // End-of-mission arbitration, in priority order: a dead ship reports
    // before a docking, a docking before an empty tank, and the clock last.
    const homeRange = distance(state.ship, HOME);
    if (homeRange > FLIGHT.departureRadius) state.departed = true;
    if (state.inventory.hull === 0) conclude('lost', 'Hull failed · expedition archived.');
    else if (state.departed && homeRange <= FLIGHT.dockingRadius) conclude('docked', 'Docked at Wayfarer · survey filed.');
    else if (state.inventory.fuel === 0) conclude('lost', 'Tank dry · expedition lost.');
    else if (state.tick >= SOL_LIMIT * TICKS_PER_SOL) conclude('expired', 'Sol 30 reached · survey filed.');
    else if (state.tick === (SOL_LIMIT - 2) * TICKS_PER_SOL) report('warning', 'Two sols remain on the mission clock.');
  }

  reset();
  return {
    get state() { return state; },
    reset,
    setCourse,
    scan,
    advance,
  };
}

// ---- the browser shell ----

function startGame(canvas, status) {
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number(params.get('seed') || 1);
  const renderer = createRenderer(canvas, Number.isFinite(seedParam) ? seedParam : 1);
  const audio = createAudio();
  const input = createInput(canvas, renderer.toLogical, audio.unlock);
  const mission = createMission((kind, message) => {
    if (status) status.textContent = message;
    audio.cue(kind);
  });
  let frozen = stageShot(params.get('shot'), mission);
  let paused = false;
  let logOffset = 0;
  let ambientTick = 0;
  let accumulator = 0;
  let previousTime;

  function paint() {
    renderer.draw(mission.state, {
      pointer: frozen ? null : input.pointer,
      offset: logOffset,
      tick: frozen ? mission.state.tick : ambientTick,
      paused,
    });
  }

  function restart() {
    mission.reset();
    if (frozen) window.__SHOT_READY__ = false;
    frozen = false;
    paused = false;
    logOffset = 0;
    ambientTick = 0;
    accumulator = 0;
    if (status) status.textContent = 'Kestrel is ready at Wayfarer Dock.';
  }

  // P holds the whole simulation — clock, drift and pulse alike — and the
  // window losing focus does the same, so an interrupted pilot never comes
  // back to a mission that flew itself into the star.
  function togglePaused() {
    if (frozen || mission.state.debrief) return;
    paused = !paused;
    accumulator = 0;
    if (status) status.textContent = paused ? 'Expedition paused.' : 'Expedition resumed.';
  }
  window.addEventListener('blur', () => {
    if (!paused && !frozen && mission.state.active && !mission.state.debrief) togglePaused();
  });

  function handleAction(action) {
    const state = mission.state;
    const { point } = action;
    if (action.type === 'mute') {
      const nowMuted = audio.toggleMute();
      if (status) status.textContent = nowMuted ? 'Sound muted.' : 'Sound on.';
      return;
    }
    if (action.type === 'pause') {
      togglePaused();
      return;
    }
    const wantsRestart = action.type === 'restart'
      || (action.type === 'click' && contains(REPLAY_BUTTON, point));
    if (state.debrief && wantsRestart) {
      restart();
      return;
    }
    if (frozen) return;
    if (action.type === 'scroll' && contains(LOG, point)) {
      const maxOffset = Math.max(0, state.log.length - LOG.visible);
      logOffset = Math.min(maxOffset, Math.max(0, logOffset + action.delta));
    }
    if (state.debrief) return;

    if (action.type === 'scan') {
      const overCard = state.cardId && contains(SITE_CARD, point);
      const aim = point && !overCard ? siteAt(point) : null;
      mission.scan(aim?.id);
      return;
    }
    if (action.type !== 'click' || !point) return;
    if (contains(SCAN_BUTTON, point)) {
      mission.scan();
    } else if (state.cardId && contains(SITE_CARD, point)) {
      if (contains(COURSE_BUTTON, point)) mission.setCourse(state.cardId);
    } else {
      const site = siteAt(point);
      if (!site) return;
      mission.setCourse(site.id);
      // A click on an in-range charted-or-not site doubles as its scan.
      if (state.active && site.trait && distance(state.ship, site) <= SCAN.range) mission.scan(site.id);
    }
  }

  function frame(time) {
    const elapsed = previousTime === undefined || document.hidden
      ? 0
      : Math.min(0.1, (time - previousTime) / 1000);
    previousTime = time;
    const logLengthBefore = mission.state.log.length;
    for (const action of input.takeActions()) handleAction(action);
    if (!frozen && !document.hidden) {
      if (paused) {
        // Held: repaint the frozen chart with the pause plate over it; the
        // simulation, the ambient tick and the engine note all stay silent.
        paint();
        audio.engine(false);
      } else {
        accumulator += elapsed;
        ambientTick += elapsed * TICKS_PER_SECOND;
        const direction = input.direction();
        while (accumulator >= STEP) {
          mission.advance(direction);
          accumulator -= STEP;
        }
        if (mission.state.log.length !== logLengthBefore) logOffset = 0;
        audio.engine(mission.state.ship.burn > 0);
        paint();
      }
    }
    window.requestAnimationFrame(frame);
  }

  function onResize() {
    renderer.resize();
    paint();
  }

  onResize();
  window.addEventListener('resize', onResize);
  if (frozen) window.__SHOT_READY__ = true;
  else if (status) status.textContent = 'Kestrel is ready at Wayfarer Dock.';
  window.requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) startGame(canvas, document.getElementById('status'));
}
