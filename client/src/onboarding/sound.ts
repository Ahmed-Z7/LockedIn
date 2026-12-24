// Small synthesized sounds, so the page ships no audio files. Nothing plays before the first tap.

let context: AudioContext | null = null;
let master: GainNode | null = null;
let isMuted = false;

export function startSound(): void {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = isMuted ? 0 : 1;
    master.connect(context.destination);
  }
  void context.resume();
}

export function setMuted(muted: boolean): void {
  isMuted = muted;
  if (context && master) master.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.03);
}

function tone(from: number, to: number, delay: number, length: number, volume: number, type: OscillatorType = 'sine'): void {
  if (!context || !master) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(master);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

/** One video flying past. */
export function playSwipe(): void {
  tone(380 + Math.random() * 500, 1500, 0, 0.09, 0.05, 'triangle');
}

/** Everything stops. */
export function playCut(): void {
  tone(110, 32, 0, 1.4, 0.5);
}

export function playGather(): void {
  tone(70, 420, 0, 2.8, 0.09, 'triangle');
  tone(140, 840, 0.4, 2.4, 0.04);
  tone(587, 587, 2.9, 1, 0.08);
  tone(880, 880, 3, 1.2, 0.05);
}

export function playLock(): void {
  tone(1400, 260, 0.78, 0.07, 0.3, 'square');
  tone(180, 70, 0.8, 0.3, 0.6);
  tone(587, 587, 1, 0.9, 0.09);
  tone(1174, 1174, 1.08, 1, 0.06);
}

export function playTap(): void {
  tone(660, 990, 0, 0.1, 0.07);
}
