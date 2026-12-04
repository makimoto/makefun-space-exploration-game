// audio.js — a tiny synthesized soundscape: no audio files, just WebAudio
// blips shaped per event. The context is created lazily on the first pilot
// input (browsers refuse it earlier), and every failure mode is silent —
// the game must fly exactly as well with the sound off.

export function createAudio() {
  let context;
  let lastEngineBlip = -Infinity;
  let muted = false;

  function unlock() {
    try {
      const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioCtor) return;
      context ??= new AudioCtor();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      // Audio unavailable (denied, unsupported): carry on without it.
    }
  }

  // One shaped tone: pitch glides from -> to over `length` seconds, with a
  // fast attack and an exponential fade so it reads as a blip, not a beep.
  function tone(from, to, length, volume, delay = 0, type = 'sine') {
    if (muted || context?.state !== 'running') return;
    const startAt = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, startAt);
    oscillator.frequency.exponentialRampToValueAtTime(to, startAt + length);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + length + 0.01);
  }

  // Event cues: a rising sweep for a scan, a two-note chime for a find, a
  // low fall for a warning, and a small fanfare for the debrief.
  function cue(kind) {
    switch (kind) {
      case 'scan':
        tone(280, 780, 0.22, 0.055, 0, 'triangle');
        break;
      case 'discovery':
      case 'refuel':
        tone(510, 680, 0.14, 0.048);
        tone(770, 965, 0.2, 0.04, 0.11);
        break;
      case 'warning':
        tone(210, 145, 0.22, 0.04, 0, 'triangle');
        break;
      case 'debrief':
        tone(392, 494, 0.18, 0.04);
        tone(523, 784, 0.28, 0.037, 0.14);
        break;
      default:
        break;
    }
  }

  // The engine is a soft periodic thump while the burn lasts, throttled so
  // it pulses rather than drones.
  function engine(burning) {
    if (!burning || muted || context?.state !== 'running') return;
    if (context.currentTime - lastEngineBlip < 0.26) return;
    lastEngineBlip = context.currentTime;
    tone(124, 56, 0.13, 0.023, 0, 'triangle');
  }

  // The M key's whole job: flip the mute and say which side it landed on, so
  // the shell can tell the pilot through the status line.
  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, cue, engine, toggleMute };
}
