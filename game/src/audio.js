export function createAudio() {
  let context;
  let lastBurn = -Infinity;

  function unlock() {
    try {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      context ??= new Audio();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      // Flight controls remain available if audio is disabled.
    }
  }

  function blip(from, to, length, volume, delay = 0, type = 'sine') {
    if (context?.state !== 'running') return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.01);
  }

  function cue(kind) {
    if (kind === 'scan') blip(280, 780, 0.22, 0.055, 0, 'triangle');
    if (kind === 'discovery' || kind === 'refuel') {
      blip(510, 680, 0.14, 0.048);
      blip(770, 965, 0.20, 0.040, 0.11);
    }
    if (kind === 'warning') blip(210, 145, 0.22, 0.040, 0, 'triangle');
    if (kind === 'debrief') {
      blip(392, 494, 0.18, 0.040);
      blip(523, 784, 0.28, 0.037, 0.14);
    }
  }

  function engine(burning) {
    if (!burning || context?.state !== 'running') return;
    if (context.currentTime - lastBurn < 0.26) return;
    lastBurn = context.currentTime;
    blip(124, 56, 0.13, 0.023, 0, 'triangle');
  }

  return { unlock, cue, engine };
}
