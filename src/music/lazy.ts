/**
 * The sound, loaded late. Tone.js and the music code that needs it are a large part of the page, so they come in their
 * own chunk: fetched in the background once the island is on screen (`preload`), and awaited on the first tap that
 * starts the sound if they have not arrived by then.
 *
 * Until the real sound is ready this one stands in: it is not started, remembers the last land, tempo and volume and
 * hands them on, and lets a bloom pass silently (nothing plays before the first tap anyway).
 *
 * The browser starts audio only inside a tap, and Safari on iOS loses the tap once anything is awaited. So when a tap
 * comes before the chunk, `begin` first makes and resumes a plain `AudioContext` (`unlockAudio`) while still inside
 * the tap, and the real sound gives that one to Tone (`setContext`) in place of its own. When the chunk is already
 * there, `begin` calls the real one at once, and Tone's own `start()` resumes its context inside the tap.
 */
import type { LandScale } from '../land.ts';
import type { Listener, Sound } from './transport.ts';

/** What `import('./transport.ts')` gives. */
export interface SoundModule {
  createSound(garden: Listener, context: AudioContext | null): Sound;
}

export interface LazyOptions {
  /** Fetches the sound code. */
  load: () => Promise<SoundModule>;
  /** Called inside a tap: a resumed `AudioContext`, or `null` where there is none. */
  unlock: () => AudioContext | null;
}

export interface LazySound extends Sound {
  /** Fetches the sound code in the background. Never fails: if it does not load, the next `begin` tries again. */
  preload(): Promise<void>;
}

export function lazySound(garden: Listener, { load, unlock }: LazyOptions): LazySound {
  let real: Sound | null = null;
  let loading: Promise<Sound> | null = null;
  let context: AudioContext | null = null;
  let land: LandScale | null = null;
  let tempo: number | null = null;
  let volume: number | null = null;

  async function make(): Promise<Sound> {
    const sound = (await load()).createSound(garden, context);
    if (land) {
      sound.setLand(land, 0);
      land = null;
    }
    real = sound;
    return sound;
  }

  function ready(): Promise<Sound> {
    loading ??= make().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  }

  /** Hands on what was set while the sound was loading. */
  function replay(sound: Sound): void {
    if (tempo !== null) {
      sound.setTempo(tempo);
      tempo = null;
    }
    if (volume !== null) {
      sound.setVolume(volume);
      volume = null;
    }
  }

  async function beginLate(bpm: number, percent: number): Promise<boolean> {
    // Still inside the tap: unlock audio now, before anything is awaited.
    context ??= unlock();
    const sound = await ready();
    return sound.begin(bpm, percent);
  }

  return {
    async begin(bpm, percent) {
      // With the real sound here, call it at once, so that Tone resumes its context inside the tap.
      const starting = real ? real.begin(bpm, percent) : beginLate(bpm, percent);
      try {
        const started = await starting;
        if (started && real) {
          replay(real);
        }
        return started;
      } catch {
        return false;
      }
    },
    started: () => real?.started() ?? false,
    togglePlay: () => real?.togglePlay() ?? false,
    setTempo(bpm) {
      if (real) {
        real.setTempo(bpm);
      } else {
        tempo = bpm;
      }
    },
    setVolume(percent) {
      if (real) {
        real.setVolume(percent);
      } else {
        volume = percent;
      }
    },
    setLand(scale, fade) {
      if (real) {
        real.setLand(scale, fade);
      } else {
        land = scale;
      }
    },
    bloom() {
      real?.bloom();
    },
    async preload() {
      try {
        await ready();
      } catch {
        // The next begin tries again.
      }
    },
  };
}

/**
 * Makes an `AudioContext` and starts it; call it inside a tap. Older iOS also wants a sound started in the tap, so it
 * plays one silent sample.
 */
export function unlockAudio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') {
    return null;
  }
  try {
    const context = new AudioContext({ latencyHint: 'interactive' });
    context.resume().catch(() => undefined);
    const silence = context.createBufferSource();
    silence.buffer = context.createBuffer(1, 1, context.sampleRate);
    silence.connect(context.destination);
    silence.start();
    return context;
  } catch {
    return null;
  }
}
