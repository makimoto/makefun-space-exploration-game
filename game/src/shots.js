// shots.js — the screenshot scenes. All four are checkpoints on ONE
// canonical flight: the same burn table and command table, replayed through
// the real mission from tick zero and frozen at each scene's tick, so every
// number on screen was earned by the physics and the survey rules — nothing
// is staged by hand. Burns use the eight keyboard directions, exactly as a
// pilot's WASD input would arrive.

const CHECKPOINTS = { cover: 1080, scan: 2018, deep: 3468, return: 4500 };

// [start tick, end tick, thrust x, thrust y]; Kestrel coasts between burns.
const BURN_TABLE = [
  // Outbound: Wayfarer to Rook Belt, Nacre and Vesper.
  [0, 56, 1, 1], [164, 246, -1, -1], [246, 307, 0, -1], [389, 455, 0, 1],
  [574, 590, -1, 0], [870, 886, 0, 1], [1015, 1024, 0, -1], [1066, 1080, 1, -1],
  // Brake and align for the scan of Rime.
  [1206, 1263, 0, -1], [1327, 1360, -1, -1], [1461, 1497, 0, 1],
  [1647, 1695, -1, -1], [1796, 1872, 1, 0], [1922, 1942, -1, -1],
  // Through Rime's intake ring, on to Pale Signal, then the turn to Verdancy.
  [2128, 2172, -1, 1], [2184, 2271, 1, 0], [2318, 2367, -1, -1],
  [2607, 2643, 0, 1], [2643, 2765, 0, -1], [2839, 2983, 0, 1], [2985, 3056, 0, -1],
  [3217, 3236, -1, 0], [3398, 3406, -1, 0],
  // Homeward: skirt the star back to Wayfarer Dock.
  [3547, 3573, 0, -1], [3619, 3641, 1, 0], [3776, 3792, 1, 1], [4040, 4072, -1, -1],
  [4240, 4245, 1, 0], [4385, 4405, -1, -1],
];

// [tick, command] pairs, applied at the top of their tick.
const COMMAND_TABLE = [
  [0, { course: 'rook' }], [135, { scan: 'rook' }],
  [244, { course: 'nacre' }], [330, { scan: 'nacre' }],
  [512, { course: 'vesper' }], [855, { scan: 'vesper' }],
  [1024, { course: 'rime' }], [1974, { scan: 'rime' }],
  [2190, { course: 'pale' }], [2450, { scan: 'pale' }],
  [3389, { course: 'verdancy' }], [3431, { scan: 'verdancy' }],
  [3462, { course: 'dock', openCard: false }],
];

export function stageShot(name, mission) {
  if (!Object.hasOwn(CHECKPOINTS, name)) return false;
  const commands = new Map(COMMAND_TABLE);
  mission.reset();
  let burnIndex = 0;
  for (let tick = 0; tick < CHECKPOINTS[name] && !mission.state.debrief; tick += 1) {
    const command = commands.get(tick);
    if (command?.course) mission.setCourse(command.course, { openCard: command.openCard });
    if (command?.scan) mission.scan(command.scan);

    if (BURN_TABLE[burnIndex]?.[1] === tick) burnIndex += 1;
    const burn = BURN_TABLE[burnIndex];
    if (burn && tick >= burn[0]) mission.advance({ x: burn[2], y: burn[3] });
    else mission.advance();
  }
  return true;
}
