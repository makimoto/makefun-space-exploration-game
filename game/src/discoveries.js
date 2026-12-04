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

export function surveyYield(site) {
  const { data, salvage, science, fuel, hull } = site.reward;
  if (fuel) return `refuel +${fuel}`;
  if (hull) return `−${hull}% HULL risk`;
  const gains = [];
  if (data) gains.push(`+DATA ${data}`);
  if (salvage) gains.push(`+SALVAGE ${salvage}`);
  if (science) gains.push(`+SCIENCE ${science}`);
  return gains.join('  ·  ');
}

export function discover(state, site) {
  if (state.charted.has(site.id)) return false;
  state.charted.add(site.id);
  creditSurvey(state.inventory, site.reward);
  const result = site.trait === 'ice' ? `fuel ice +${site.reward.fuel}` : (surveyYield(site) || 'no returns');
  record(state, 'discovery', `${site.name} · ${result}`);
  state.discovery = { id: site.id, tick: state.tick };
  return true;
}
