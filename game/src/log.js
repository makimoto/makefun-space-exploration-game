// log.js — the ship's log, newest entry first. The log is the expedition's
// memory and half of what the screenshots have to prove, so entries are
// plain data — a sol, a kind, a line of text — and every writer in the game
// funnels through record().

import { solAt } from './config.js';

export function createLog() {
  return [{ sol: 0, kind: 'flight', text: 'Kestrel is ready at Wayfarer Dock.' }];
}

export function record(state, kind, text) {
  state.log.unshift({ sol: solAt(state.tick), kind, text });
}
