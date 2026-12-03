import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SOUND_PREFERENCE_KEY, SoundEffects } from './sound-effects';

class FakeParam {
  setValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}
class FakeNode {
  connect = vi.fn((next: unknown) => next);
}
class FakeOscillator extends FakeNode {
  type = '';
  frequency = { value: 0 };
  start = vi.fn();
  stop = vi.fn();
}
class FakeGain extends FakeNode {
  gain = new FakeParam();
}
const oscillators: FakeOscillator[] = [];
class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  createOscillator() {
    const o = new FakeOscillator();
    oscillators.push(o);
    return o;
  }
  createGain() {
    return new FakeGain();
  }
}

describe('SoundEffects', () => {
  afterEach(() => {
    localStorage.clear();
    oscillators.length = 0;
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('plays a short synthesized chime per effect', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const sound = TestBed.inject(SoundEffects);
    sound.play('correct');
    expect(oscillators.map((o) => Math.round(o.frequency.value))).toEqual([784, 1047]);
    sound.play('mastered');
    expect(oscillators).toHaveLength(6);
    for (const o of oscillators) expect(o.stop).toHaveBeenCalled();
  });

  it('stays silent when turned off, and remembers the choice', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const sound = TestBed.inject(SoundEffects);
    expect(sound.enabled()).toBe(true);
    sound.toggle();
    sound.play('incorrect');
    expect(oscillators).toHaveLength(0);
    expect(localStorage.getItem('pracstack:' + SOUND_PREFERENCE_KEY)).toBe('off');
  });

  it('starts off when turned off earlier', () => {
    localStorage.setItem('pracstack:' + SOUND_PREFERENCE_KEY, 'off');
    expect(TestBed.inject(SoundEffects).enabled()).toBe(false);
  });

  it('never throws without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    expect(() => TestBed.inject(SoundEffects).play('correct')).not.toThrow();
  });
});
