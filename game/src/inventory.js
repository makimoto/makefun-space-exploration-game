import { FUEL, solAt } from './config.js';

const EXPIRY_PENALTY = 12;

export function createInventory() {
  return { fuel: FUEL.capacity, data: 0, salvage: 0, science: 0, hull: 100 };
}

export function creditSurvey(inventory, reward) {
  inventory.data += reward.data ?? 0;
  inventory.salvage += reward.salvage ?? 0;
  inventory.science += reward.science ?? 0;
}

export function debriefFor(state, reason) {
  const time = solAt(state.tick);
  const { data, salvage, science } = state.inventory;
  const penalties = {
    docked: 0,
    expired: EXPIRY_PENALTY,
    lost: salvage + Math.ceil(data / 2) + Math.ceil(science / 2),
  };
  const penalty = penalties[reason];
  const score = Math.max(0, data + salvage + science - time - penalty);
  let grade = 'C';
  if (reason !== 'lost' && score >= 16) grade = 'B';
  if (reason === 'docked' && score >= 42) grade = score >= 57 ? 'S' : 'A';
  return { reason, time, score, grade, penalty };
}
