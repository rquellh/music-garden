/**
 * Gives a plant its voice and plays its phrase on the transport, a 16th note at a time. Notes are scheduled at the
 * exact time the transport passes in, and the plant's glow is drawn at that same moment through `Draw`.
 */
import { Gain, Loop, Panner, Time, getDraw, getTransport } from 'tone';
import { clamp01, mtof } from '../math.ts';
import { must } from '../must.ts';
import type { AudioGraph, Plant, PlantType, StepEvent } from '../types.ts';
import { duck } from './mixer.ts';
import { STEP_TICKS, chordAt, inMode, pentaMidi } from './scale.ts';
import { disposeVoice, makeVoice } from './voices.ts';

/** Shows a note on the plant: which part (`idx`), how hard, and for pads how long. */
export type NoteHandler = (p: Plant, idx: number, vel: number, dur?: number) => void;

/**
 * The most plants of one type that sound on the same 16th: past it the later plants rest for that step, so sixteen
 * plants never pile up into a wall. Earlier-planted plants come first.
 */
const STEP_CAP: Record<PlantType, number> = {
  bell: 3,
  moss: 4,
  reed: 3,
  drum: 3,
  vine: 4,
  chime: 2,
  geode: 2,
  cactus: 3,
  lily: 3,
};

/** How many plants of each type have played at `capTime`. */
const used = new Map<PlantType, number>();
let capTime = -1;

function admit(type: PlantType, time: number): boolean {
  if (Math.abs(time - capTime) > 0.001) {
    capTime = time;
    used.clear();
  }
  const n = used.get(type) ?? 0;
  if (n >= STEP_CAP[type]) {
    return false;
  }
  used.set(type, n + 1);
  return true;
}

/** How far grown the plant's music is: from sparse to its full phrase over 30 seconds. */
const maturity = (p: Plant): number => clamp01((performance.now() - p.born) / 1000 / 30);

const freq = (p: Plant, i: number): number => mtof(pentaMidi(p.phrase.root, i));

const bars = (n: number): number => Time('1m').toSeconds() * n;

/** Plays one step's notes at `time`, and returns what to show for it. */
function play(
  p: Plant,
  ev: StepEvent,
  step: number,
  time: number,
  audio: AudioGraph,
): Parameters<NoteHandler> {
  const ph = p.phrase;
  const voice = must(p.audio).voice;
  const v = ev.v ?? 0.7;
  const i = ev.i ?? 0;
  const mat = maturity(p);
  switch (p.type) {
    case 'bell':
      voice.trigger(freq(p, i), 1.2, time, v);
      return [p, i, v];
    case 'reed':
      voice.trigger(freq(p, i), 0.11, time, v);
      return [p, i, v];
    case 'drum': {
      const n = ev.n ?? 0;
      voice.trigger(mtof(inMode(n)), 0.3, time, v);
      duck(audio, time, v);
      return [p, ev.kick === true ? 0 : 1 + (n % 2), v];
    }
    case 'vine':
      voice.trigger(freq(p, i), 0.2, time, v);
      if (ev.dbl === true && mat > 0.3) {
        voice.trigger(freq(p, i + 2), 0.2, time + Time('32n').toSeconds(), v * 0.7);
      }
      return [p, i, v];
    case 'moss': {
      const chord = chordAt(step);
      const n = 3 + Math.round(mat * 2);
      const notes = [chord[0], ...ph.order.slice(0, n - 1).map((k) => chord[k])].map((m) =>
        mtof(must(m) + ph.oct),
      );
      const dur = bars(ev.short === true ? 1 : 2) * 0.92;
      voice.trigger(notes, dur, time, ev.short === true ? 0.35 : 0.55);
      return [p, 0, 1, dur];
    }
    case 'chime': {
      // a small struck cluster, strummed a few milliseconds apart
      const degrees = ev.dbl === true && mat > 0.3 ? [i, i + 1, i + 3] : [i, i + 2];
      degrees.forEach((d, k) => {
        voice.trigger(freq(p, d), 2.4, time + k * 0.03, v * (1 - k * 0.18));
      });
      return [p, i, v];
    }
    case 'geode': {
      const dur = bars(ev.short === true ? 1.8 : 3.6);
      voice.trigger([freq(p, i), freq(p, i + 3)], dur, time, v);
      return [p, 0, v, dur];
    }
    case 'cactus':
      voice.trigger(freq(p, i), 0.5, time, v);
      if (ev.dbl === true && mat > 0.3) {
        voice.trigger(freq(p, i + 2), 0.4, time + Time('32n').toSeconds(), v * 0.6);
      }
      return [p, i, v];
    case 'lily': {
      const dur = bars(ev.short === true ? 0.5 : 1) * 0.95;
      voice.trigger(freq(p, i), dur, time, v);
      return [p, i, v, dur];
    }
  }
}

function tick(p: Plant, time: number, audio: AudioGraph, onNote: NoteHandler): void {
  if (!p.audio || p.wilting) {
    return;
  }
  const step = Math.round(getTransport().getTicksAtTime(time) / STEP_TICKS);
  const ph = p.phrase;
  const ev = ph.steps[((step % ph.len) + ph.len) % ph.len];
  if (!ev) {
    return;
  }
  const growth = clamp01((performance.now() - p.born) / 2500);
  if (growth < 1 && ev.thr !== 0) {
    return;
  }
  if (ev.thr > ph.base + ph.grow * maturity(p)) {
    return;
  }
  // muted plants still glow in time, but do not take a place under the cap
  if (!p.muted && !admit(p.type, time)) {
    return;
  }
  const shown = play(p, ev, step, time, audio);
  getDraw().schedule(() => onNote(...shown), time);
}

export function attachAudio(p: Plant, audio: AudioGraph | null, onNote: NoteHandler): void {
  if (!audio || p.audio || p.wilting) {
    return;
  }
  const gain = new Gain(p.muted ? 0 : 1);
  const pan = new Panner(p.pan);
  gain.connect(pan);
  pan.connect(audio.bus[p.type]);
  const voice = makeVoice(p.type);
  voice.output.connect(gain);
  const loop = new Loop((time) => tick(p, time, audio, onNote), '16n');
  const t0 = (Math.floor(getTransport().ticks / STEP_TICKS) + 1) * STEP_TICKS;
  loop.start(`${t0}i`);
  p.audio = { gain, pan, voice, loop };
}

/** Stops the phrase, fades the plant out over `fade` seconds, and frees its nodes once the tails have rung out. */
export function detachAudio(p: Plant, fade: number): void {
  const a = p.audio;
  if (!a) {
    return;
  }
  p.audio = null;
  try {
    a.loop.stop();
    a.loop.dispose();
  } catch {
    // already gone
  }
  try {
    a.gain.gain.rampTo(0, fade);
  } catch {
    // nothing to fade
  }
  setTimeout(
    () => {
      try {
        disposeVoice(a.voice);
        a.gain.dispose();
        a.pan.dispose();
      } catch {
        // already gone
      }
    },
    fade * 1000 + 6000,
  );
}
