// inventory.js — the hold and the grade sheet. Cargo is what the survey
// earned; the debrief turns cargo, time and the manner of the ending into
// the expedition's score, and only a ship that actually docked can take the
// top grades home.

import { FUEL, solAt } from './config.js';

// Running past the Sol 30 limit costs a flat penalty on top of the sols.
const EXPIRY_PENALTY = 12;

export function createInventory() {
  return { fuel: FUEL.capacity, data: 0, salvage: 0, science: 0, hull: 100 };
}

export function creditSurvey(inventory, reward) {
  inventory.data += reward.data ?? 0;
  inventory.salvage += reward.salvage ?? 0;
  inventory.science += reward.science ?? 0;
}

// What a lost expedition forfeits: all of its salvage, and half (rounded up)
// of its data and its science.
function lossPenalty({ data, salvage, science }) {
  return salvage + Math.ceil(data / 2) + Math.ceil(science / 2);
}

export function debriefFor(state, reason) {
  const time = solAt(state.tick);
  const { data, salvage, science } = state.inventory;
  const penalty = reason === 'docked'
    ? 0
    : reason === 'expired'
      ? EXPIRY_PENALTY
      : lossPenalty(state.inventory);
  const score = Math.max(0, data + salvage + science - time - penalty);
  // Grades respect the outcome first: lost caps at C, expiry at B, and the
  // A/S band is reserved for ships that came home.
  let grade = 'C';
  if (reason !== 'lost' && score >= 16) grade = 'B';
  if (reason === 'docked' && score >= 42) grade = score >= 57 ? 'S' : 'A';
  return { reason, time, score, grade, penalty };
}
