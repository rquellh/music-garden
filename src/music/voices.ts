/** The synth each plant type plays. */
import { FMSynth, MembraneSynth, PolySynth, Synth } from 'tone';
import { must } from '../must.ts';
import type { PlantType, Voice } from '../types.ts';

function poly(s: PolySynth<FMSynth> | PolySynth<Synth>): Voice {
  return {
    output: s,
    trigger: (f, d, t, v) => {
      s.triggerAttackRelease(f, d, t, v);
    },
  };
}

function mono(s: Synth | MembraneSynth): Voice {
  return {
    output: s,
    trigger: (f, d, t, v) => {
      s.triggerAttackRelease(Array.isArray(f) ? must(f[0]) : f, d, t, v);
    },
  };
}

function bell(): Voice {
  const s = new PolySynth(FMSynth, {
    harmonicity: 3.01,
    modulationIndex: 9,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.003, decay: 1.4, sustain: 0, release: 1.6 },
    modulation: { type: 'sine' },
    modulationEnvelope: { attack: 0.002, decay: 0.35, sustain: 0, release: 0.4 },
  });
  s.maxPolyphony = 8;
  s.volume.value = -15;
  return poly(s);
}

function moss(): Voice {
  const s = new PolySynth(Synth, {
    oscillator: { type: 'fattriangle', count: 2, spread: 18 },
    envelope: { attack: 2.4, decay: 1.2, sustain: 0.7, release: 4 },
  });
  s.maxPolyphony = 16;
  s.volume.value = -23;
  return poly(s);
}

function reed(): Voice {
  const s = new Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.004, decay: 0.2, sustain: 0, release: 0.15 },
  });
  s.volume.value = -14;
  return mono(s);
}

function drum(): Voice {
  const s = new MembraneSynth({
    pitchDecay: 0.045,
    octaves: 3.5,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.002, decay: 0.55, sustain: 0, release: 0.3 },
  });
  s.volume.value = -7;
  return mono(s);
}

function vine(): Voice {
  const s = new PolySynth(Synth, {
    oscillator: { type: 'sine' },
    envelope: { attack: 0.004, decay: 0.35, sustain: 0, release: 0.7 },
  });
  s.maxPolyphony = 10;
  s.volume.value = -19;
  return poly(s);
}

const MAKERS: Record<PlantType, () => Voice> = { bell, moss, reed, drum, vine };

export const makeVoice = (type: PlantType): Voice => MAKERS[type]();
