// discoveries.js — what a completed scan finds, and how the finding is
// worded everywhere it appears (site card, banner, ship's log). One table of
// traits with their display titles and inks; one yield formatter; one entry
// point that charts the site, credits the cargo and writes the log row.

import { creditSurvey } from './inventory.js';
import { record } from './log.js';

export const TRAITS = {
  ice: { title: 'FUEL ICE', color: '#84e5ff' },
  ruins: { title: 'RUINS', color: '#d2b7ff' },
  ore: { title: 'ORE VEIN', color: '#ffc288' },
  storm: { title: 'STORM', color: '#ff8d78' },
  garden: { title: 'GARDEN', color: '#c6fa95' },
  empty: { title: 'EMPTY', color: '#aab8d6' },
};

// The reward line for a site, e.g. "+DATA 22  ·  +SALVAGE 10". Fuel ice and
// the storm's hull risk are phrased as their own kinds of yield.
export function surveyYield(site) {
  const reward = site.reward;
  if (reward.fuel) return `+${reward.fuel} FUEL`;
  if (reward.hull) return `−${reward.hull}% HULL risk`;
  const parts = [];
  if (reward.data) parts.push(`+DATA ${reward.data}`);
  if (reward.salvage) parts.push(`+SALVAGE ${reward.salvage}`);
  if (reward.science) parts.push(`+SCIENCE ${reward.science}`);
  return parts.join('  ·  ');
}

// Chart a site for the first time. Returns false when it was already known,
// so callers can tell a fresh discovery from a redundant scan.
export function discover(state, site) {
  if (state.charted.has(site.id)) return false;
  state.charted.add(site.id);
  creditSurvey(state.inventory, site.reward);
  const summary = site.trait === 'ice'
    ? `fuel ice +${site.reward.fuel}`
    : surveyYield(site) || 'no returns';
  record(state, 'discovery', `${site.name} · ${summary}`);
  state.discovery = { id: site.id, tick: state.tick };
  return true;
}
