import { FUEL, solAt } from './config.js';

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
  const score = data + salvage + science - time;
  const grade = score >= 57 ? 'S' : score >= 42 ? 'A' : score >= 16 ? 'B' : 'C';
  return { reason, time, score, grade };
}
