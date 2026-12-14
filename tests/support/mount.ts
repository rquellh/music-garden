// Opens the real page in jsdom: the real index.html (with its styles) and the real app, loaded afresh each time.
// Only the edges are fake: see browser.ts.
import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';
import html from '../../index.html?raw';
import type { Journey } from '../../src/game/save.ts';
import { FakeFrames, FakeSound, FakeStage } from './browser.ts';

export { screen, within } from '@testing-library/dom';
export type { UserEvent } from '@testing-library/user-event';

/** Where the journey is kept between visits. */
export const JOURNEY_KEY = 'music-garden:journey:v1';

export interface MountOptions {
  /** A journey saved on an earlier visit; leave out for a first visit. */
  journey?: Partial<Journey>;
  reducedMotion?: boolean;
}

export interface Mounted {
  user: UserEvent;
  stage: FakeStage;
  sound: FakeSound;
  frames: FakeFrames;
}

let listeners: AbortController | null = null;

/** Open the page: a bare island, the tray and the meter, with no sound until the first tap. */
export async function mountPage({
  journey,
  reducedMotion = false,
}: MountOptions = {}): Promise<Mounted> {
  const page = new DOMParser().parseFromString(html, 'text/html');
  for (const script of page.querySelectorAll('script')) {
    script.remove();
  }
  document.head.replaceChildren(...page.querySelectorAll('style'));
  document.body.innerHTML = page.body.innerHTML;
  if (journey) {
    localStorage.setItem(
      JOURNEY_KEY,
      JSON.stringify({ current: 'meadow', reached: ['meadow'], hinted: true, ...journey }),
    );
  }

  const frames = new FakeFrames();
  frames.install();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reducedMotion && query.includes('prefers-reduced-motion'),
  }));

  listeners = new AbortController(); // so the listeners the page puts on the window come off again
  const { signal } = listeners;
  const listen = window.addEventListener.bind(window);
  const spy = vi
    .spyOn(window, 'addEventListener')
    .mockImplementation((type, listener) => listen(type, listener, { signal }));
  // The page's modules find their elements as they load, so each visit loads them afresh.
  vi.resetModules();
  const { startApp } = await import('../../src/app.ts');
  let stage: FakeStage | null = null;
  let sound: FakeSound | null = null;
  startApp({
    createStage: (canvas) => {
      stage = new FakeStage(canvas);
      return stage;
    },
    createSound: (garden) => {
      sound = new FakeSound(garden);
      return sound;
    },
  });
  spy.mockRestore();
  if (!stage || !sound) {
    throw new Error('The app did not ask for its picture and sound.');
  }
  frames.advance(0.1);

  return { user: userEvent.setup({ delay: null }), stage, sound, frames };
}

/** Undo everything mountPage did, as leaving the page would. The setup file calls it after each test. */
export function leavePage(): void {
  listeners?.abort();
  vi.useRealTimers(); // drops the timeouts still waiting
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.head.replaceChildren();
  document.body.replaceChildren();
}

/** Tap the chosen seed in the tray, as a first tap that starts the sound does, and wait for the sound's answer. */
export async function startSound(user: UserEvent): Promise<void> {
  const tray = screen.getByRole('navigation', { name: 'Seeds' });
  await user.click(within(tray).getByRole('button', { pressed: true }));
  await settle();
}

/** Open the page and start the sound. */
export async function mountBegun(options?: MountOptions): Promise<Mounted> {
  const mounted = await mountPage(options);
  await startSound(mounted.user);
  return mounted;
}

/** Press the tray's More button, which opens the sheet of controls. */
export async function openSheet(user: UserEvent): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: 'More controls' }));
  return screen.getByRole('dialog', { name: 'Garden controls' });
}

/** Let promises the page is waiting on settle (the sound starting, a journey's next step). */
export async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
}

/** The 3D view of the island. */
export const theIsland = () => screen.getByLabelText(/^Floating island garden/);

/** The middle of the view, where the camera looks: always on the island. */
export const MIDDLE: Point = [window.innerWidth / 2, window.innerHeight / 2];

type Point = [x: number, y: number];

/** A quick tap on the view at [x, y], as a mouse click: plants the chosen seed, or picks the plant there. */
export async function tapIsland(
  user: UserEvent,
  [clientX, clientY]: Point = MIDDLE,
): Promise<void> {
  await user.pointer({
    keys: '[MouseLeft]',
    target: theIsland(),
    coords: { clientX, clientY },
  });
}

/** Press a seed in the tray from the keyboard: it is chosen and planted in an open spot. */
export async function plantFromKeyboard(user: UserEvent, name: string): Promise<void> {
  screen.getByRole('button', { name }).focus();
  await user.keyboard('{Enter}');
}

/** Drag a slider's handle. user-event cannot move one, so after the press this does what the browser does. */
export async function slideTo(
  user: UserEvent,
  handle: HTMLInputElement,
  value: number,
): Promise<void> {
  await user.click(handle);
  handle.value = String(value);
  handle.dispatchEvent(new Event('input', { bubbles: true }));
}

export function slider(name: string | RegExp): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('slider', { name });
}

/** The seeds the tray offers, by name, in order (the tray's More button is not a seed). */
export function traySeeds(): Array<string> {
  const tray = screen.getByRole('navigation', { name: 'Seeds' });
  return within(tray)
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label') ?? '')
    .filter((name) => name !== 'More controls');
}

/** The plant count screen readers are given, such as "3 of 16 plants". */
export const plantCount = () => screen.getByText(/ of 16 plants$/).textContent;

/** The journey the next visit would find. */
export { loadJourney as savedJourney } from '../../src/game/save.ts';
