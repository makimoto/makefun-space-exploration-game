# KESTREL DRIFT

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/makimoto/makefun-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/makimoto/makefun-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

[![GitHub stars](https://img.shields.io/github/stars/makimoto/makefun-space-exploration-game)](https://github.com/makimoto/makefun-space-exploration-game/stargazers)
[![Open issues](https://img.shields.io/github/issues/makimoto/makefun-space-exploration-game)](https://github.com/makimoto/makefun-space-exploration-game/issues)
[![Last commit](https://img.shields.io/github/last-commit/makimoto/makefun-space-exploration-game)](https://github.com/makimoto/makefun-space-exploration-game/commits)

Pilot Kestrel from Wayfarer Dock, survey a single star system, and bring home what you find. The map, flight instruments, and ship's log stay in view throughout the expedition.

## How to play

Run `node serve.ts` with Node.js 22 or later, then open the game in a desktop browser. [Play locally](http://localhost:8080)

Thrust to launch and start the clock. Kestrel keeps drifting when you let go, and the star bends your trajectory. Its corona deflects the ship and damages the hull on contact. Use short burns and counter-thrust to leave fuel for the return leg.

Scan a site within 122 chart units to reveal its trait. After discovering Rime's fuel ice, fly inside its intake ring to collect up to 40 fuel. Survey the outer sites for the largest rewards.

Fly within docking range of Wayfarer Dock to file your survey. Your score starts at DATA + SALVAGE + SCIENCE − elapsed SOLS. An expedition still out at Sol 30 loses 12 points and can earn up to Grade B. Hull failure or an empty tank ends the expedition at Grade C and forfeits all salvage plus half of both data and science, rounding each loss up.

## Controls

| Control | Action |
| --- | --- |
| WASD or arrow keys | Thrust in the desired direction. Release to coast. |
| Click a site | Mark a course. If the site is in scan range, fire a pulse. |
| Space or Scan button | Scan a nearby site or an in-range course target. Point at a site and press Space to aim directly. |
| Set course on a site card | Mark that site as the course target. |
| Mouse wheel over the ship's log | Review older entries. |
| P | Pause the expedition (the window losing focus pauses it too). |
| M | Mute or unmute the synthesized audio cues. |
| Enter or the debrief button | Fly again after debrief. |

## Sites and traits

| Site | Body | Scan trait | Result |
| --- | --- | --- | --- |
| Wayfarer Dock | Home station | — | Launch and return for debrief. |
| Nacre | Teal ocean world | RUINS | +12 DATA |
| Rook Belt | Asteroid cluster | ORE VEIN | +4 SALVAGE |
| Vesper | Ringed gas giant | EMPTY | No survey returns. |
| Rime | Ice moon | FUEL ICE | Up to +40 FUEL when collected after scanning. |
| Cinder | Cracked lava world | STORM | Entering the ash storm costs 18% HULL. |
| Pale Signal | Derelict beacon | RUINS | Relic yields +22 DATA and +10 SALVAGE. |
| Verdancy | Rust desert world | GARDEN | Living oasis yields +30 SCIENCE. |

## License

Released under the MIT License. [LICENSE](LICENSE)
