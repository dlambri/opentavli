/** Short synthesized sounds, so there are no audio files to load or license. */
let context: AudioContext | undefined;

function knock(at: number, frequency: number, volume: number): void {
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequency, at);
  oscillator.frequency.exponentialRampToValueAtTime(frequency / 3, at + 0.07);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.1);
}

/** Call it from a user action, or the browser may keep the sound off. */
export function playSound(sound: 'dice' | 'checker'): void {
  try {
    context ??= new AudioContext();
    void context.resume();
    const now = context.currentTime;
    if (sound === 'checker') knock(now, 420, 0.25);
    else
      [0, 0.06, 0.11, 0.19].forEach((delay, i) => {
        knock(now + delay, 900 - i * 90, 0.15);
      });
  } catch {
    // Sound is not available here.
  }
}
