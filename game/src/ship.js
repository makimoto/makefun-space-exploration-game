import { FLIGHT, MAP, STAR, STEP } from './config.js';
import { HOME } from './starmap.js';

export function createShip() {
  return { x: HOME.x, y: HOME.y, vx: 0, vy: 0, heading: -0.4, burn: 0 };
}

export function gravityAt(x, y) {
  const dx = STAR.x - x;
  const dy = STAR.y - y;
  const strength = STAR.pull / (dx * dx + dy * dy + STAR.softening ** 2) ** 1.5;
  return { x: dx * strength, y: dy * strength };
}

function limitSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > FLIGHT.maxSpeed) {
    ship.vx *= FLIGHT.maxSpeed / speed;
    ship.vy *= FLIGHT.maxSpeed / speed;
  }
}

function deflectCorona(ship) {
  const dx = ship.x - STAR.x;
  const dy = ship.y - STAR.y;
  const range = Math.hypot(dx, dy);
  if (range > STAR.coronaRadius) return false;

  const outwardX = range ? dx / range : Math.cos(ship.heading);
  const outwardY = range ? dy / range : Math.sin(ship.heading);
  const radialSpeed = ship.vx * outwardX + ship.vy * outwardY;
  const kick = Math.max(STAR.coronaKick, -radialSpeed * FLIGHT.rebound) - radialSpeed;
  ship.vx += outwardX * kick;
  ship.vy += outwardY * kick;
  limitSpeed(ship);
  ship.x = STAR.x + outwardX * (STAR.coronaRadius + 1);
  ship.y = STAR.y + outwardY * (STAR.coronaRadius + 1);
  return true;
}

export function advanceShip(ship, direction, throttle) {
  const { x: gx, y: gy } = gravityAt(ship.x, ship.y);
  const magnitude = Math.hypot(direction.x, direction.y);
  const acceleration = magnitude ? FLIGHT.thrust * throttle / magnitude : 0;
  ship.vx += (gx + direction.x * acceleration) * STEP;
  ship.vy += (gy + direction.y * acceleration) * STEP;
  ship.burn = throttle;
  if (throttle > 0) ship.heading = Math.atan2(direction.y, direction.x);

  limitSpeed(ship);
  ship.x += ship.vx * STEP;
  ship.y += ship.vy * STEP;
  const minX = MAP.x + MAP.inset;
  const maxX = MAP.x + MAP.width - MAP.inset;
  const minY = MAP.y + MAP.inset;
  const maxY = MAP.y + MAP.height - MAP.inset;
  const hitX = ship.x < minX || ship.x > maxX;
  const hitY = ship.y < minY || ship.y > maxY;
  if (hitX) {
    ship.x = Math.max(minX, Math.min(maxX, ship.x));
    ship.vx *= -FLIGHT.rebound;
  }
  if (hitY) {
    ship.y = Math.max(minY, Math.min(maxY, ship.y));
    ship.vy *= -FLIGHT.rebound;
  }
  return { hitBoundary: hitX || hitY, hitCorona: deflectCorona(ship) };
}
