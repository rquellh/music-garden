// The notes the garden plays (src/music/scale.ts): every melodic note goes through pentaMidi, so it must land in the
// current land's key and scale; pads play the land's chords.
import { afterEach, describe, expect, it } from 'vitest';
import { LANDS } from '../../src/land.ts';
import {
  chordAt,
  chords,
  currentScale,
  inMode,
  pentaMidi,
  setScale,
} from '../../src/music/scale.ts';
import { must } from '../../src/must.ts';

const pitchClass = (m: number) => ((m % 12) + 12) % 12;
const MEADOW = must(LANDS[0]).scale;

afterEach(() => {
  setScale(MEADOW);
});

describe.each(LANDS)('in the $name', (land) => {
  const { key, steps } = land.scale;
  const inScale = new Set(steps.map((s) => pitchClass(key + s)));

  it('plays every pentatonic note in the land’s key and steps', () => {
    setScale(land.scale);
    for (const base of [36, 48, 60, 72, 84, 96]) {
      for (let i = -12; i <= 16; i++) {
        expect(inScale.has(pitchClass(pentaMidi(base, i))), `base ${base}, step ${i}`).toBe(true);
      }
    }
  });

  it('climbs one step at a time, and an octave every five steps', () => {
    setScale(land.scale);
    for (let i = -10; i < 15; i++) {
      expect(pentaMidi(60, i + 1)).toBeGreaterThan(pentaMidi(60, i));
      expect(pentaMidi(60, i + 5)).toBe(pentaMidi(60, i) + 12);
    }
  });

  it('has pad chords of several notes each, and plays them in turn, two bars each', () => {
    setScale(land.scale);
    expect(chords().length).toBeGreaterThan(0);
    for (const chord of chords()) {
      expect(chord.length).toBeGreaterThanOrEqual(3);
      for (const note of chord) {
        expect(note).toBeGreaterThanOrEqual(24);
        expect(note).toBeLessThanOrEqual(96);
      }
    }
    expect(chordAt(0)).toBe(chords()[0]);
    expect(chordAt(31)).toBe(chords()[0]);
    expect(chordAt(32)).toBe(chords()[1 % chords().length]);
    expect(chordAt(32 * chords().length)).toBe(chords()[0]);
  });

  it('moves the drums’ notes into the notes of its chords', () => {
    setScale(land.scale);
    const mode = new Set(land.scale.chords.flat().map(pitchClass));
    for (const n of [38, 41, 43, 45, 50]) {
      expect(mode.has(pitchClass(inMode(n))), `drum note ${n}`).toBe(true);
      expect(Math.abs(inMode(n) - n)).toBeLessThanOrEqual(6);
    }
  });
});

describe('changing land', () => {
  it('plays in the meadow until told otherwise, and in the new land after', () => {
    expect(currentScale()).toBe(MEADOW);
    const crystal = must(LANDS.find((l) => l.id === 'crystal')).scale;

    setScale(crystal);

    expect(currentScale()).toBe(crystal);
    expect(pentaMidi(60, 0)).toBe(60 + crystal.key);
  });

  it('leaves the meadow’s drum notes as they always were', () => {
    for (const n of [38, 41, 43, 45, 50]) {
      expect(inMode(n)).toBe(n);
    }
  });
});
