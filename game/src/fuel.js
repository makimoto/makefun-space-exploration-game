import { FUEL, STEP } from './config.js';
import { distance } from './starmap.js';

export function drawFuel(inventory) {
  const cost = FUEL.burnPerSecond * STEP;
  const used = Math.min(cost, inventory.fuel);
  inventory.fuel = Math.max(0, inventory.fuel - used);
  return used / cost;
}

export function collectIce(state, site) {
  if (site.trait !== 'ice' || !state.charted.has(site.id) || state.harvested.has(site.id)
      || distance(state.ship, site) > FUEL.intakeRadius) return 0;

  const added = Math.min(site.reward.fuel, FUEL.capacity - state.inventory.fuel);
  if (added <= 0) return 0;
  state.inventory.fuel += added;
  state.harvested.add(site.id);
  return added;
}
