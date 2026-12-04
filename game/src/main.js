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
const COAST = { x: 0, y: 0 };

export function createMission(emit = () => {}) {
  let state;
  let warningTicks;

  function reset() {
    state = {
      tick: 0, active: false, departed: false, debrief: null,
      ship: createShip(), inventory: createInventory(), log: createLog(),
      charted: new Set(), harvested: new Set(), storms: new Set(),
      courseId: null, cardId: null, pulse: null, discovery: null, scanNoticeUntil: 0,
    };
    warningTicks = new Map();
  }

  function report(kind, message) {
    record(state, kind, message);
    emit(kind, message);
  }

  function warn(key, message) {
    const previous = warningTicks.get(key) ?? -Infinity;
    if (state.tick - previous < TICKS_PER_SECOND) return;
    warningTicks.set(key, state.tick);
    report('warning', message);
  }

  function finish(reason, message) {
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
      warn('docked', 'Thrust to launch Kestrel first.');
      return;
    }
    const { status, target } = fireScan(state, aimId);
    state.scanNoticeUntil = 0;
    if (status === 'fired') emit('scan', `Pulse sent toward ${target.name}.`);
    if (status === 'range') warn(`range-${target.id}`, `${target.name} is outside scan range.`);
    if (status === 'surveyed') {
      state.scanNoticeUntil = state.tick + 2 * TICKS_PER_SECOND;
      emit('status', 'Already surveyed.');
    }
  }

  function checkSites() {
    for (const site of ICE_SITES) {
      const fuel = collectIce(state, site);
      if (fuel) report('refuel', `${site.name} intake · +${Math.round(fuel)} fuel`);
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

  function advance(direction = COAST) {
    if (state.debrief) return;
    const thrusting = direction.x !== 0 || direction.y !== 0;
    if (!state.active && !thrusting) return;
    if (!state.active) {
      state.active = true;
      report('flight', 'Kestrel cleared Wayfarer Dock.');
    }

    state.tick += 1;
    const fuelBefore = state.inventory.fuel;
    const throttle = thrusting ? drawFuel(state.inventory) : 0;
    const { hitBoundary, hitCorona } = advanceShip(state.ship, direction, throttle);
    if (hitBoundary) warn('chart', 'Chart limit · drift deflected.');
    if (hitCorona) {
      state.inventory.hull = Math.max(0, state.inventory.hull - STAR.coronaDamage);
      report('warning', `Wayfarer Star corona · −${STAR.coronaDamage}% hull · deflected outward.`);
    }
    if (fuelBefore > FUEL.warning && state.inventory.fuel <= FUEL.warning) {
      report('warning', `Fuel below ${FUEL.warning} · conserve thrust.`);
    }

    if (advanceScan(state)) emit('discovery', state.log[0].text);
    checkSites();

    const homeRange = distance(state.ship, HOME);
    if (homeRange > FLIGHT.departureRadius) state.departed = true;
    if (state.inventory.hull === 0) finish('lost', 'Hull failed · expedition archived.');
    else if (state.departed && homeRange <= FLIGHT.dockingRadius) finish('docked', 'Docked at Wayfarer · survey filed.');
    else if (state.inventory.fuel === 0) finish('lost', 'Tank dry · expedition lost.');
    else if (state.tick >= SOL_LIMIT * TICKS_PER_SOL) finish('expired', 'Sol 30 reached · survey filed.');
    else if (state.tick === (SOL_LIMIT - 2) * TICKS_PER_SOL) {
      report('warning', 'Two sols remain on the mission clock.');
    }
  }

  reset();
  return { get state() { return state; }, reset, setCourse, scan, advance };
}

function startGame(canvas, status) {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1);
  const renderer = createRenderer(canvas, Number.isFinite(seed) ? seed : 1);
  const audio = createAudio();
  const input = createInput(canvas, renderer.toLogical, audio.unlock);
  const mission = createMission((kind, message) => {
    if (status) status.textContent = message;
    audio.cue(kind);
  });
  let frozen = stageShot(params.get('shot'), mission);
  let logOffset = 0;
  let ambientTick = 0;
  let accumulator = 0;
  let previousTime;

  function paint() {
    renderer.draw(mission.state, {
      pointer: frozen ? null : input.pointer,
      offset: logOffset,
      tick: frozen ? mission.state.tick : ambientTick,
    });
  }

  function restart() {
    mission.reset();
    if (frozen) window.__SHOT_READY__ = false;
    frozen = false;
    logOffset = 0;
    ambientTick = 0;
    accumulator = 0;
    if (status) status.textContent = 'Kestrel is ready at Wayfarer Dock.';
  }

  function handle(action) {
    const state = mission.state;
    const { point } = action;
    if (state.debrief && (action.type === 'restart' || (action.type === 'click' && contains(REPLAY_BUTTON, point)))) {
      restart();
      return;
    }
    if (frozen) return;
    if (action.type === 'scroll' && contains(LOG, point)) {
      const max = Math.max(0, state.log.length - LOG.visible);
      logOffset = Math.min(max, Math.max(0, logOffset + action.delta));
    }
    if (state.debrief) return;

    if (action.type === 'scan') {
      const aim = point && !(state.cardId && contains(SITE_CARD, point)) ? siteAt(point) : null;
      mission.scan(aim?.id);
    } else if (action.type === 'click' && point) {
      if (contains(SCAN_BUTTON, point)) mission.scan();
      else if (state.cardId && contains(SITE_CARD, point)) {
        if (contains(COURSE_BUTTON, point)) mission.setCourse(state.cardId);
      } else {
        const site = siteAt(point);
        if (!site) return;
        mission.setCourse(site.id);
        if (state.active && site.trait && distance(state.ship, site) <= SCAN.range) mission.scan(site.id);
      }
    }
  }

  function frame(time) {
    const elapsed = previousTime === undefined || document.hidden ? 0 : Math.min(0.1, (time - previousTime) / 1000);
    previousTime = time;
    const logLength = mission.state.log.length;
    for (const action of input.takeActions()) handle(action);
    if (!frozen && !document.hidden) {
      accumulator += elapsed;
      ambientTick += elapsed * TICKS_PER_SECOND;
      const direction = input.direction();
      while (accumulator >= STEP) {
        mission.advance(direction);
        accumulator -= STEP;
      }
      if (mission.state.log.length !== logLength) logOffset = 0;
      audio.engine(mission.state.ship.burn > 0);
      paint();
    }
    window.requestAnimationFrame(frame);
  }

  function resize() {
    renderer.resize();
    paint();
  }

  resize();
  window.addEventListener('resize', resize);
  if (frozen) window.__SHOT_READY__ = true;
  else if (status) status.textContent = 'Kestrel is ready at Wayfarer Dock.';
  window.requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) startGame(canvas, document.getElementById('status'));
}
