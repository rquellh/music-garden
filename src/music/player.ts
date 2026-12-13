/** Gives a plant its voice and plays its phrase on the transport, a 16th note at a time. */
import { Gain, Loop, Panner, Time, getDraw, getTransport } from 'tone';
import { clamp01, mtof } from '../math.ts';
import { must } from '../must.ts';
import type { AudioGraph, Plant, StepEvent } from '../types.ts';
import { CHORDS, STEP_TICKS, pentaMidi } from './scale.ts';
import { makeVoice } from './voices.ts';

/** Shows a note on the plant: which part (`idx`), how hard, and for pads how long. */
export type NoteHandler = (p: Plant, idx: number, vel: number, dur?: number) => void;

/** How far grown the plant's music is: from sparse to its full phrase over 30 seconds. */
const maturity = (p: Plant): number => clamp01((performance.now() - p.born) / 1000 / 30);

/** Plays one step's notes at `time`, and returns what to show for it. */
function play(p: Plant, ev: StepEvent, step: number, time: number): Parameters<NoteHandler> {
  const ph = p.phrase;
  const voice = must(p.audio).voice;
  const v = ev.v ?? 0.7;
  const i = ev.i ?? 0;
  const mat = maturity(p);
  switch (p.type) {
    case 'bell':
      voice.trigger(mtof(pentaMidi(ph.root, i)), 1.2, time, v);
      return [p, i, v];
    case 'reed':
      voice.trigger(mtof(pentaMidi(ph.root, i)), 0.11, time, v);
      return [p, i, v];
    case 'drum': {
      const n = ev.n ?? 0;
      voice.trigger(mtof(n), 0.3, time, v);
      return [p, ev.kick === true ? 0 : 1 + (n % 2), v];
    }
    case 'vine':
      voice.trigger(mtof(pentaMidi(ph.root, i)), 0.2, time, v);
      if (ev.dbl === true && mat > 0.3) {
        voice.trigger(
          mtof(pentaMidi(ph.root, i + 2)),
          0.2,
          time + Time('32n').toSeconds(),
          v * 0.7,
        );
      }
      return [p, i, v];
    case 'moss': {
      const chord = must(CHORDS[Math.floor(step / 32) % CHORDS.length]);
      const n = 3 + Math.round(mat * 2);
      const notes = [chord[0], ...ph.order.slice(0, n - 1).map((k) => chord[k])].map((m) =>
        mtof(must(m) + ph.oct),
      );
      const dur = Time(ev.short === true ? '1m' : '2m').toSeconds() * 0.92;
      voice.trigger(notes, dur, time, ev.short === true ? 0.35 : 0.55);
      return [p, 0, 1, dur];
    }
  }
}

function tick(p: Plant, time: number, onNote: NoteHandler): void {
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
  // Played just after the transport callback, still well before `time`. A polysynth makes its voices as it needs
  // them, and a new moss voice drops its default oscillators without a time, which Tone warns about when it happens
  // inside a transport callback.
  queueMicrotask(() => {
    try {
      const shown = play(p, ev, step, time);
      getDraw().schedule(() => onNote(...shown), time);
    } catch {
      // Voice stealing has edge cases: skip the note.
    }
  });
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
  const loop = new Loop((time) => tick(p, time, onNote), '16n');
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
        a.voice.output.dispose();
        a.gain.dispose();
        a.pan.dispose();
      } catch {
        // already gone
      }
    },
    fade * 1000 + 4500,
  );
}
