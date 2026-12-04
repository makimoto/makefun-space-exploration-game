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

export function advanceShip(ship, direction, throttle) {
  const { x: gx, y: gy } = gravityAt(ship.x, ship.y);
  const magnitude = Math.hypot(direction.x, direction.y);
  const acceleration = magnitude ? FLIGHT.thrust * throttle / magnitude : 0;
  ship.vx += (gx + direction.x * acceleration) * STEP;
  ship.vy += (gy + direction.y * acceleration) * STEP;
  ship.burn = throttle;
  if (throttle > 0) ship.heading = Math.atan2(direction.y, direction.x);

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > FLIGHT.maxSpeed) {
    ship.vx *= FLIGHT.maxSpeed / speed;
    ship.vy *= FLIGHT.maxSpeed / speed;
  }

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
  return hitX || hitY;
}
