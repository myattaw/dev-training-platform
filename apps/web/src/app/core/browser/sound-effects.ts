import { Injectable, signal } from '@angular/core';
import { readString, writeString } from './browser-storage';

export type SoundEffect = 'correct' | 'partial' | 'incorrect' | 'mastered' | 'complete';

export const SOUND_PREFERENCE_KEY = 'sound';

/** One note: frequency (Hz), start offset and length (seconds). */
interface Note {
  readonly hz: number;
  readonly at: number;
  readonly length: number;
}

/**
 * Short, original chimes, synthesized with the Web Audio API: no audio files,
 * nothing to download. Kept soft; a wrong answer is a gentle low pair, never a
 * buzzer.
 */
const EFFECTS: Readonly<Record<SoundEffect, { wave: OscillatorType; notes: readonly Note[] }>> = {
  correct: {
    wave: 'sine',
    notes: [
      { hz: 783.99, at: 0, length: 0.18 }, // G5
      { hz: 1046.5, at: 0.09, length: 0.32 }, // C6
    ],
  },
  partial: {
    wave: 'sine',
    notes: [
      { hz: 587.33, at: 0, length: 0.16 }, // D5
      { hz: 659.25, at: 0.1, length: 0.26 }, // E5
    ],
  },
  incorrect: {
    wave: 'triangle',
    notes: [
      { hz: 329.63, at: 0, length: 0.18 }, // E4
      { hz: 261.63, at: 0.14, length: 0.3 }, // C4
    ],
  },
  mastered: {
    wave: 'sine',
    notes: [
      { hz: 523.25, at: 0, length: 0.2 }, // C5
      { hz: 659.25, at: 0.11, length: 0.2 }, // E5
      { hz: 783.99, at: 0.22, length: 0.2 }, // G5
      { hz: 1046.5, at: 0.33, length: 0.55 }, // C6
    ],
  },
  complete: {
    wave: 'sine',
    notes: [
      { hz: 659.25, at: 0, length: 0.18 }, // E5
      { hz: 783.99, at: 0.12, length: 0.35 }, // G5
    ],
  },
};

const VOLUME = 0.12;

/**
 * Answer sounds. On unless the learner turned them off (remembered in this
 * browser). Never throws: a browser without Web Audio simply stays silent.
 * The first sound follows a click or key press (submitting an answer), which
 * browsers require before audio may play.
 */
@Injectable({ providedIn: 'root' })
export class SoundEffects {
  readonly enabled = signal(readString(SOUND_PREFERENCE_KEY) !== 'off');
  private context: AudioContext | undefined;

  toggle(): void {
    const on = !this.enabled();
    this.enabled.set(on);
    writeString(SOUND_PREFERENCE_KEY, on ? 'on' : 'off');
  }

  play(effect: SoundEffect): void {
    if (!this.enabled()) return;
    try {
      const ctx = this.audio();
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const { wave, notes } = EFFECTS[effect];
      const start = ctx.currentTime + 0.01;
      for (const note of notes) this.tone(ctx, wave, note, start);
    } catch {
      /* audio unavailable: stay silent */
    }
  }

  private audio(): AudioContext | undefined {
    if (this.context) return this.context;
    if (typeof AudioContext !== 'function') return undefined;
    this.context = new AudioContext();
    return this.context;
  }

  private tone(ctx: AudioContext, wave: OscillatorType, note: Note, start: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = note.hz;
    const t0 = start + note.at;
    const t1 = t0 + note.length;
    // Quick attack, smooth exponential release: no clicks.
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(VOLUME, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }
}
