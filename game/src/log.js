import { solAt } from './config.js';

export function createLog() {
  return [{ sol: 0, kind: 'flight', text: 'Kestrel is ready at Wayfarer Dock.' }];
}

export function record(state, kind, text) {
  state.log.unshift({ sol: solAt(state.tick), kind, text });
}
