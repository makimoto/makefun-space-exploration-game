// starmap.js — the Wayfarer chart: eight hand-authored places and nothing
// procedural. Positions, sizes and label anchors are placed by hand so every
// body reads at a glance and the two richest sites sit far enough out that
// reaching them is a fuel decision, not a stroll.

const DOCK = {
  id: 'dock', name: 'Wayfarer Dock', type: 'station', className: 'HOME STATION',
  x: 145, y: 421, radius: 22, hue: '#a5e4ed', labelX: 145, labelY: 474,
};

const SURVEYED_BODIES = [
  {
    id: 'nacre', name: 'Nacre', type: 'ocean', className: 'OCEAN WORLD',
    x: 284, y: 333, radius: 34, hue: '#60e1cf', labelX: 284, labelY: 394,
    trait: 'ruins', reward: { data: 12 }, description: 'Tidal ruins mapped beneath the sea.',
  },
  {
    id: 'rook', name: 'Rook Belt', type: 'asteroids', className: 'ASTEROID FIELD',
    x: 338, y: 540, radius: 34, hue: '#ceb6a1', labelX: 348, labelY: 599,
    trait: 'ore', reward: { salvage: 4 }, description: 'Nickel recovered from the rubble.',
  },
  {
    id: 'vesper', name: 'Vesper', type: 'gas', className: 'RINGED GIANT',
    x: 424, y: 226, radius: 48, hue: '#f6bc9b', labelX: 432, labelY: 305,
    trait: 'empty', reward: {}, description: 'Only cloud bands on this pass.',
  },
  {
    id: 'rime', name: 'Rime', type: 'ice', className: 'ICE MOON',
    x: 613, y: 247, radius: 29, hue: '#a0e7ff', labelX: 613, labelY: 319,
    trait: 'ice', reward: { fuel: 40 }, description: 'Fly inside the intake ring to refuel.',
  },
  {
    id: 'cinder', name: 'Cinder', type: 'lava', className: 'VOLCANIC WORLD',
    x: 586, y: 571, radius: 40, hue: '#ff8c6c', labelX: 585, labelY: 638,
    trait: 'storm', reward: { hull: 18 }, description: 'Charged ash can strip the hull.',
  },
  {
    id: 'pale', name: 'Pale Signal', type: 'beacon', className: 'DERELICT BEACON',
    x: 786, y: 548, radius: 26, hue: '#d6baff', labelX: 788, labelY: 603,
    trait: 'ruins', reward: { data: 22, salvage: 10 }, description: 'Intact relic and a lost star chart.',
  },
  {
    id: 'verdancy', name: 'Verdancy', type: 'desert', className: 'RUST DESERT',
    x: 821, y: 334, radius: 47, hue: '#e0a282', labelX: 825, labelY: 404,
    trait: 'garden', reward: { science: 30 }, description: 'A living oasis beneath the rust dunes.',
  },
];

export const SITES = [DOCK, ...SURVEYED_BODIES];
export const HOME = DOCK;
export const SURVEY_SITES = SURVEYED_BODIES;

const INDEX = new Map(SITES.map((site) => [site.id, site]));

export function siteById(id) {
  return INDEX.get(id) ?? null;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Hit-testing forgivingly: a click lands on a site if it falls inside the
// body's disc (with a margin) or on its two-line label beneath it.
export function siteAt(point) {
  const hit = SITES.find((site) => {
    const onBody = distance(point, site) <= site.radius + 12;
    const onLabel = Math.abs(point.x - site.labelX) <= 57
      && point.y >= site.labelY - 15
      && point.y <= site.labelY + 19;
    return onBody || onLabel;
  });
  return hit ?? null;
}
