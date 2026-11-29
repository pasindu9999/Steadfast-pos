import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createBeep } from './beep';

function fakeAudio() {
  const started: { frequency: number; seconds: number }[] = [];
  class FakeAudioContext {
    currentTime = 0;
    destination = {};
    resume = vi.fn(() => Promise.resolve());
    createGain() {
      return { gain: { value: 1 }, connect: vi.fn() };
    }
    createOscillator() {
      const frequency = { value: 0 };
      return {
        frequency,
        connect: vi.fn(),
        start: vi.fn(),
        stop: (at: number) => started.push({ frequency: frequency.value, seconds: at }),
      };
    }
  }
  return { Context: FakeAudioContext as unknown as typeof AudioContext, started };
}

describe('createBeep', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('opens the audio device only once the screen has had time to show the item', () => {
    const { Context, started } = fakeAudio();
    const opened = vi.fn();
    const Watched = class extends (Context as unknown as new () => object) {
      constructor() {
        super();
        opened();
      }
    };
    const beep = createBeep(Watched as unknown as typeof AudioContext);

    beep('ok');

    expect(opened).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(opened).toHaveBeenCalledOnce();
    expect(started).toHaveLength(1);

    // Once it is open, a tone plays at once.
    beep('ok');
    expect(started).toHaveLength(2);
    expect(opened).toHaveBeenCalledOnce();
  });

  it('plays a higher, shorter tone for success than for an error', () => {
    const { Context, started } = fakeAudio();
    const beep = createBeep(Context);

    beep('ok');
    beep('error');
    vi.runAllTimers();

    expect(started).toHaveLength(2);
    expect(started[0]!.frequency).toBeGreaterThan(started[1]!.frequency);
    expect(started[0]!.seconds).toBeLessThan(started[1]!.seconds);
  });

  it('stays silent where there is no audio', () => {
    expect(() => createBeep(undefined)('ok')).not.toThrow();
  });

  it('never lets a sound problem stop a sale', () => {
    class Broken {
      constructor() {
        throw new Error('NotAllowedError');
      }
    }

    expect(() => {
      createBeep(Broken as unknown as typeof AudioContext)('ok');
      vi.runAllTimers();
    }).not.toThrow();
  });
});
