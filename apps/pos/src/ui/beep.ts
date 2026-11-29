/** Short tones for scan feedback, made on the device so they work offline. */
export type Tone = 'ok' | 'error';

const TONES: Record<Tone, { hz: number; seconds: number }> = {
  ok: { hz: 880, seconds: 0.08 },
  error: { hz: 220, seconds: 0.25 },
};

const VOLUME = 0.1;

/** Long enough for the screen to have been drawn, too short to be heard as late. */
const AFTER_PAINT_MS = 100;

export function createBeep(
  Context: typeof AudioContext | undefined = globalThis.AudioContext,
): (tone: Tone) => void {
  let context: AudioContext | undefined;

  function play(Audio: typeof AudioContext, tone: Tone): void {
    try {
      context ??= new Audio();
      // Browsers start audio suspended until the first key press or tap.
      void context.resume().catch(() => undefined);
      const { hz, seconds } = TONES[tone];
      const gain = context.createGain();
      gain.gain.value = VOLUME;
      gain.connect(context.destination);
      const oscillator = context.createOscillator();
      oscillator.frequency.value = hz;
      oscillator.connect(gain);
      oscillator.start();
      oscillator.stop(context.currentTime + seconds);
    } catch {
      // A sound is never worth interrupting a sale for.
    }
  }

  return (tone) => {
    if (!Context) return;
    if (context) play(Context, tone);
    // Opening the audio device takes some tens of milliseconds the first time, which must not hold
    // back the item on the screen (docs/PERFORMANCE.md).
    else setTimeout(() => play(Context, tone), AFTER_PAINT_MS);
  };
}
