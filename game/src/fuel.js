// fuel.js — the tank: how thrust spends it, and how Rime's ice refills it.
// Fuel is the expedition's real clock; the sol counter is only the deadline.

import { FUEL, STEP } from './config.js';
import { distance } from './starmap.js';

// Burn one tick of thrust. Returns the throttle actually delivered — 1 at a
// full burn, proportionally less on the tick the tank runs dry, so the ship
// sputters instead of stopping mid-frame.
export function drawFuel(inventory) {
  const tickCost = FUEL.burnPerSecond * STEP;
  const spent = Math.min(tickCost, inventory.fuel);
  inventory.fuel = Math.max(0, inventory.fuel - spent);
  return spent / tickCost;
}

// Fly a charted ice site through its intake ring and the deposit is yours —
// once, capped by the room left in the tank, and only if at least a unit of
// it actually fits (a +0 harvest neither counts nor consumes the deposit).
export function collectIce(state, site) {
  if (site.trait !== 'ice') return 0;
  if (!state.charted.has(site.id) || state.harvested.has(site.id)) return 0;
  if (distance(state.ship, site) > FUEL.intakeRadius) return 0;
  const room = FUEL.capacity - state.inventory.fuel;
  const taken = Math.min(site.reward.fuel, room);
  if (taken <= 0) return 0;
  state.inventory.fuel += taken;
  state.harvested.add(site.id);
  return taken;
}
