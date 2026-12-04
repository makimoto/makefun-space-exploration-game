// ship.js — Kestrel's flight model: inertia first, always.
// Thrust accelerates, the star's gravity bends every coast, the chart edge
// and the star's corona bounce the ship back into play, and nothing ever
// stops her dead — she drifts until the pilot says otherwise.

import { FLIGHT, MAP, STAR, STEP } from './config.js';
import { HOME } from './starmap.js';

export function createShip() {
  return { x: HOME.x, y: HOME.y, vx: 0, vy: 0, heading: -0.4, burn: 0 };
}

// Inverse-cube pull toward the star, softened at the centre so the maths
// stays finite for a ship skimming the corona.
export function gravityAt(x, y) {
  const dx = STAR.x - x;
  const dy = STAR.y - y;
  const falloff = (dx * dx + dy * dy + STAR.softening ** 2) ** 1.5;
  return { x: (dx * STAR.pull) / falloff, y: (dy * STAR.pull) / falloff };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed <= FLIGHT.maxSpeed) return;
  const shrink = FLIGHT.maxSpeed / speed;
  ship.vx *= shrink;
  ship.vy *= shrink;
}

// The corona is a hard shell: crossing it reflects the radial velocity with
// the flight rebound factor, guarantees a minimum outward kick, and parks
// the ship just outside the shell.
function bounceOffCorona(ship) {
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
  clampSpeed(ship);
  ship.x = STAR.x + outwardX * (STAR.coronaRadius + 1);
  ship.y = STAR.y + outwardY * (STAR.coronaRadius + 1);
  return true;
}

export function advanceShip(ship, direction, throttle) {
  const gravity = gravityAt(ship.x, ship.y);
  const magnitude = Math.hypot(direction.x, direction.y);
  const acceleration = magnitude ? (FLIGHT.thrust * throttle) / magnitude : 0;
  ship.vx += (gravity.x + direction.x * acceleration) * STEP;
  ship.vy += (gravity.y + direction.y * acceleration) * STEP;
  ship.burn = throttle;
  if (throttle > 0) ship.heading = Math.atan2(direction.y, direction.x);

  clampSpeed(ship);
  ship.x += ship.vx * STEP;
  ship.y += ship.vy * STEP;

  // Chart limits: clamp the position and mirror the velocity, damped.
  const bounds = {
    left: MAP.x + MAP.inset,
    right: MAP.x + MAP.width - MAP.inset,
    top: MAP.y + MAP.inset,
    bottom: MAP.y + MAP.height - MAP.inset,
  };
  const crossedX = ship.x < bounds.left || ship.x > bounds.right;
  const crossedY = ship.y < bounds.top || ship.y > bounds.bottom;
  if (crossedX) {
    ship.x = Math.max(bounds.left, Math.min(bounds.right, ship.x));
    ship.vx *= -FLIGHT.rebound;
  }
  if (crossedY) {
    ship.y = Math.max(bounds.top, Math.min(bounds.bottom, ship.y));
    ship.vy *= -FLIGHT.rebound;
  }
  return { hitBoundary: crossedX || crossedY, hitCorona: bounceOffCorona(ship) };
}
