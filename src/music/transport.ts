/** Starting the sound on the first tap, and play, pause, tempo and volume after that. */
import { getTransport, setContext, start } from 'tone';
import type { LandScale } from '../land.ts';
import type { AudioGraph } from '../types.ts';
import { plugEngine } from './engine.ts';
import { bloom, initAudio, updateMix, volToGain, wash } from './mixer.ts';
import { attachAudio, detachAudio } from './player.ts';
import { setScale } from './scale.ts';

/** What the sound needs from the garden. */
export interface Listener {
  audio: AudioGraph | null;
  playing: boolean;
  attachAll(): void;
  updateMix(): void;
}

export interface Sound {
  /** Starts the audio (once) and the transport. Resolves to whether it worked. */
  begin(tempo: number, volume: number): Promise<boolean>;
  started(): boolean;
  /** Pauses or resumes; returns whether it is now playing. */
  togglePlay(): boolean;
  setTempo(bpm: number): void;
  setVolume(percent: number): void;
  /** Move to a land's scale; existing phrases re-pitch on their next loop. `fade` seconds of reverb-wash crossfade. */
  setLand(scale: LandScale, fade: number): void;
  /** A short swell when the bloom meter fills: a rising shimmer + a sustained chord of the current land, about 4 s. */
  bloom(): void;
}

/**
 * Makes the sound and plugs the plants' voices into the garden. `context`, when given, is an `AudioContext` already
 * resumed inside a tap (see `lazy.ts`): Tone then uses it in place of its own, which nothing has unlocked.
 */
export function createSound(garden: Listener, context: AudioContext | null = null): Sound {
  if (context) {
    setContext(context, true);
  }
  plugEngine({ attach: attachAudio, detach: detachAudio, mix: updateMix });
  let started = false;
  /** A scale change waiting for the top of its reverb wash. */
  let pending: ReturnType<typeof setTimeout> | null = null;
  return {
    async begin(tempo, volume) {
      if (started) {
        return true;
      }
      try {
        await start();
        const transport = getTransport();
        transport.bpm.value = tempo;
        garden.audio = initAudio(volume);
        garden.attachAll();
        garden.updateMix();
        transport.start('+0.08');
        started = true;
        garden.playing = true;
        return true;
      } catch {
        return false;
      }
    },
    started: () => started,
    togglePlay() {
      const transport = getTransport();
      if (garden.playing) {
        transport.pause();
        garden.playing = false;
      } else {
        transport.start('+0.05');
        garden.playing = true;
      }
      return garden.playing;
    },
    setTempo(bpm) {
      if (started) {
        getTransport().bpm.rampTo(bpm, 0.3);
      }
    },
    setVolume(percent) {
      garden.audio?.master.gain.rampTo(volToGain(percent), 0.1);
    },
    setLand(scale, fade) {
      if (pending !== null) {
        clearTimeout(pending);
        pending = null;
      }
      const audio = garden.audio;
      // Before the first tap there is no sound yet: just remember the scale.
      if (!audio || !started || fade <= 0) {
        setScale(scale);
        return;
      }
      pending = wash(audio, fade, () => {
        pending = null;
        setScale(scale);
      });
    },
    bloom() {
      if (garden.audio && started) {
        bloom(garden.audio);
      }
    },
  };
}
