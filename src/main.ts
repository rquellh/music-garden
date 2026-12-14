/**
 * The page's entry: starts the app with the real picture and sound. The sound code (with Tone.js) is its own chunk,
 * fetched once the island has been drawn (`music/lazy.ts`).
 */
import { startApp } from './app.ts';
import { lazySound, unlockAudio } from './music/lazy.ts';
import type { Listener } from './music/transport.ts';
import { createStage } from './world/stage.ts';

/** Runs `task` after the next two frames have been drawn, when the page is next idle (or a second later at most). */
function afterFirstFrames(task: () => void): void {
  const idle = (): void => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(task, { timeout: 1000 });
    } else {
      setTimeout(task, 50);
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(idle));
}

function createSound(garden: Listener) {
  const sound = lazySound(garden, {
    load: () => import('./music/transport.ts'),
    unlock: unlockAudio,
  });
  afterFirstFrames(() => void sound.preload());
  return sound;
}

startApp({ createStage, createSound });
