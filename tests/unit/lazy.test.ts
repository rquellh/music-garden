// The sound that loads late (src/music/lazy.ts): until Tone.js has arrived it stands in for the real sound, remembers
// the land, tempo and volume the page set and hands them on, and unlocks audio inside the first tap if that tap comes
// before the sound code.
import { describe, expect, it } from 'vitest';
import { LANDS } from '../../src/land.ts';
import type { LandScale } from '../../src/land.ts';
import { lazySound } from '../../src/music/lazy.ts';
import type { SoundModule } from '../../src/music/lazy.ts';
import type { Listener, Sound } from '../../src/music/transport.ts';
import { must } from '../../src/must.ts';

const MEADOW = must(LANDS[0]).scale;
const CRYSTAL = must(LANDS[1]).scale;
const DUNES = must(LANDS[2]).scale;

/** The real sound, as far as the stand-in can tell: it writes down what it is asked. */
class RecordedSound implements Sound {
  calls: Array<string> = [];
  lands: Array<{ scale: LandScale; fade: number }> = [];
  #started = false;

  async begin(tempo: number, volume: number): Promise<boolean> {
    await Promise.resolve();
    this.calls.push(`begin ${tempo} ${volume}`);
    this.#started = true;
    return true;
  }
  started(): boolean {
    return this.#started;
  }
  togglePlay(): boolean {
    this.calls.push('togglePlay');
    return true;
  }
  setTempo(bpm: number): void {
    this.calls.push(`tempo ${bpm}`);
  }
  setVolume(percent: number): void {
    this.calls.push(`volume ${percent}`);
  }
  setLand(scale: LandScale, fade: number): void {
    this.lands.push({ scale, fade });
  }
  bloom(): void {
    this.calls.push('bloom');
  }
}

const garden = (): Listener => ({
  audio: null,
  playing: false,
  attachAll: () => undefined,
  updateMix: () => undefined,
});

/** A sound code that arrives when the test says so, or fails to. */
function slowModule() {
  const real = new RecordedSound();
  const contexts: Array<AudioContext | null> = [];
  const waiting: Array<{ resolve: (m: SoundModule) => void; reject: (e: Error) => void }> = [];
  const load = () =>
    new Promise<SoundModule>((resolve, reject) => {
      waiting.push({ resolve, reject });
    });
  const module: SoundModule = {
    createSound(_garden, context) {
      contexts.push(context);
      return real;
    },
  };
  return {
    real,
    contexts,
    load,
    loads: () => waiting.length,
    arrive: () => must(waiting.at(-1)).resolve(module),
    fail: () => must(waiting.at(-1)).reject(new Error('offline')),
  };
}

const noUnlock = () => null;

describe('before the sound code has loaded', () => {
  it('is silent and lets a bloom, play and pause pass', () => {
    const { load } = slowModule();
    const sound = lazySound(garden(), { load, unlock: noUnlock });

    sound.bloom();

    expect(sound.started()).toBe(false);
    expect(sound.togglePlay()).toBe(false);
  });

  it('hands on the last land it was moved to, without a crossfade', async () => {
    const mod = slowModule();
    const sound = lazySound(garden(), { load: mod.load, unlock: noUnlock });

    sound.setLand(CRYSTAL, 2);
    sound.setLand(DUNES, 2);
    const loaded = sound.preload();
    mod.arrive();
    await loaded;

    expect(mod.real.lands).toEqual([{ scale: DUNES, fade: 0 }]);
  });

  it('hands on the tempo and volume set while the first tap waited for it, once started', async () => {
    const mod = slowModule();
    const sound = lazySound(garden(), { load: mod.load, unlock: noUnlock });

    const begun = sound.begin(80, 60);
    sound.setTempo(96);
    sound.setVolume(40);
    sound.setVolume(30);
    mod.arrive();

    expect(await begun).toBe(true);
    expect(mod.real.calls).toEqual(['begin 80 60', 'tempo 96', 'volume 30']);
    expect(sound.started()).toBe(true);
  });
});

describe('the first tap', () => {
  it('unlocks audio inside the tap when the sound code has not arrived, and hands that context on', async () => {
    const mod = slowModule();
    const unlocked: AudioContext = Object.create(AudioContextLike);
    let unlocks = 0;
    const sound = lazySound(garden(), {
      load: mod.load,
      unlock: () => {
        unlocks++;
        return unlocked;
      },
    });

    const begun = sound.begin(80, 60);
    expect(unlocks).toBe(1);
    mod.arrive();
    await begun;

    expect(mod.contexts).toEqual([unlocked]);
  });

  it('calls the real sound at once when the code is already there, and unlocks nothing itself', async () => {
    const mod = slowModule();
    let unlocks = 0;
    const sound = lazySound(garden(), {
      load: mod.load,
      unlock: () => {
        unlocks++;
        return null;
      },
    });
    const loaded = sound.preload();
    mod.arrive();
    await loaded;

    const begun = sound.begin(80, 60);
    sound.setLand(MEADOW, 1.5);

    expect(await begun).toBe(true);
    expect(unlocks).toBe(0);
    expect(mod.contexts).toEqual([null]);
    expect(mod.real.lands).toEqual([{ scale: MEADOW, fade: 1.5 }]);
  });

  it('says the sound could not start when the code fails to load, and the next tap fetches it again', async () => {
    const mod = slowModule();
    const sound = lazySound(garden(), { load: mod.load, unlock: noUnlock });

    const first = sound.begin(80, 60);
    mod.fail();
    expect(await first).toBe(false);

    const second = sound.begin(80, 60);
    mod.arrive();

    expect(await second).toBe(true);
    expect(mod.loads()).toBe(2);
  });
});

/** Stands for an `AudioContext`, which Node does not have: the stand-in only passes it on. */
const AudioContextLike = {};
