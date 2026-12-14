---
name: vitest-testing
description: Expert at writing, debugging, and fixing Music garden's Vitest tests - integration tests that open the real page in jsdom (with only the picture, sound and clock replaced), and Node unit tests of the bloom meter, harmony, the journey between lands, saving, scales and phrases. Use when testing the first tap, the tray, planting, the popover, the sheet, the meter or travel, adding a rule for every land or plant type, or fixing failing Vitest tests.
allowed-tools: Read, Edit, Write, Glob, Grep, Bash(npx vitest*), Bash(npm test*), Bash(npm run test*)
---

# Vitest testing - Music garden

**How** to write Vitest tests. For **what** to test at which layer, use `test-planning`. For Playwright, use
`e2e-testing`.

## 1. Principles

1. **Write tests. Not too many. Mostly integration.** Open the real page and use it.
2. **Replace only the edges, never the garden's own modules.** The edges are the picture (`createStage`), the sound
   (`createSound`), the screen and its clock, and what jsdom cannot do (a 2D canvas, layout of the canvas, pointer
   capture). Everything else in `src/`, and `index.html`, is always the real one. No `vi.mock`.
3. **Find things as a person does**, by role and name.
4. **Test behavior.** Assert what a person sees, or what an edge was asked for. Never private state;
   `window.gardenReport()` is for the E2E tests.
5. **Keep tests readable.** Linear, no if/else, plain words, US English. `must(list[i])`, not `list[i]!`.

## 2. Quick reference

| Item                                                 | Where                         |
| ---------------------------------------------------- | ----------------------------- |
| Config (two projects)                                | `vitest.config.ts`            |
| Integration tests (project `integration`, jsdom)     | `tests/integration/*.test.ts` |
| Unit tests (project `unit`, Node)                    | `tests/unit/*.test.ts`        |
| Opening the page, and helpers                        | `tests/support/mount.ts`      |
| The fakes, and jsdom's gaps                          | `tests/support/browser.ts`    |
| Integration setup (matchers, gaps, leaving the page) | `tests/support/setup.ts`      |
| Unit setup (the one `window` question modules ask)   | `tests/support/node.ts`       |

| To run           | Command                                                       |
| ---------------- | ------------------------------------------------------------- |
| Everything       | `npm test`                                                    |
| Watch            | `npm run test:watch`                                          |
| One project      | `npx vitest run --project integration` or `--project unit`    |
| One file         | `npx vitest run tests/integration/journey.test.ts`            |
| One test by name | `npx vitest run tests/integration/journey.test.ts -t "carry"` |

## 3. Opening the page

```ts
import { describe, expect, it } from 'vitest';
import { mountBegun, plantCount, plantFromKeyboard, screen } from '../support/mount.ts';
```

Import `screen`, `within` and the type `UserEvent` from `mount.ts`, not from Testing Library. Never import
`userEvent`: the mount gives you `user`.

`src/main.ts` starts the real page with `startApp({ createStage, createSound })`; the mount calls `startApp` from
`src/app.ts` with fakes. The page's modules find their elements as they load, so every mount loads them afresh
(`vi.resetModules()` and a dynamic import). A module the test imports itself is therefore another copy: compare what
the page hands an edge with `toEqual`, not `toBe`.

| Helper                                        | What it does                                                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `await mountPage({ journey, reducedMotion })` | Opens the page, silent until the first tap. `journey`: a saved journey (`Partial<Journey>`), merged over `{ current: 'meadow', reached: ['meadow'], hinted: true }` |
| `await mountBegun(options)`                   | The same, then starts the sound with a first tap on the chosen seed                                                                                                 |
| `await startSound(user)`                      | Taps the chosen seed in the tray (a first tap) and waits for the sound's answer                                                                                     |
| `await openSheet(user)`                       | Presses the tray's More button; returns the sheet (`dialog` named Garden controls)                                                                                  |
| `await settle()`                              | Lets the page's promises run: after a trip's frames, before checking where it arrived                                                                               |
| `await tapIsland(user, [x, y]?)`              | A quick click on the 3D view; `MIDDLE` (the default) is always on the island                                                                                        |
| `await plantFromKeyboard(user, 'Moss pad')`   | Focuses a seed and presses Enter: it is planted at once in an open spot                                                                                             |
| `await slideTo(user, slider(/^Tempo/), 96)`   | Drags a slider's handle, which user-event cannot do                                                                                                                 |
| `traySeeds()`                                 | The seeds the tray offers, by name, in the tray's order                                                                                                             |
| `plantCount()`                                | The plant count given to screen readers, such as `'3 of 16 plants'`                                                                                                 |
| `theIsland()`, `savedJourney()`               | The 3D view; the journey the next visit would find (the real `loadJourney`)                                                                                         |

Each mount returns `{ user, stage, sound, frames }`. Mount in each test, not in `beforeEach`. Nothing needs undoing:
the setup file leaves the page and clears storage.

The page has its real styles, so `toBeVisible()` knows about `hidden` and the toast. Nothing is laid out and media
queries do not apply: sizes, places, the bottom sheet and phone layouts belong to the E2E tests.

## 4. The fakes

| Fake     | A test reads                                                                                      | A test sets            |
| -------- | ------------------------------------------------------------------------------------------------- | ---------------------- |
| `stage`  | `drawn` (frames drawn), `scene`, `camera`                                                         |                        |
| `sound`  | `status` (silent, playing, paused), `tempo`, `volume`, `lands` (each `{ scale, fade }`), `blooms` | `broken` (begin fails) |
| `frames` |                                                                                                   | `advance(seconds)`     |

`FakeStage` implements `Stage` from `src/world/stage.ts` with a real three.js scene, camera and orbit controls, so a
tap finds the island and the plants by the real raycasting; drawing a frame only updates every object's place, as a
render does first. `FakeSound` implements `Sound` from `src/music/transport.ts` and, as the real one does, sets the
garden's `playing` (which the meter needs). If those interfaces change, `npm run typecheck` says what the fakes lack.

### Time

Time moves only when a test draws frames, 50 ms each (the page counts at most 50 ms a frame), and the page's timeouts
move with it. Plants grow up in 30 seconds of frames, which take a fraction of a second to draw:

```ts
it('fills only once plants are grown', async () => {
  const { user, frames } = await mountBegun({ journey: { meters: { meadow: 0.5 } } });
  for (const seed of MEADOW_SEEDS) {
    await plantFromKeyboard(user, seed);
  }

  frames.advance(20);
  expect(meter()).toHaveAttribute('aria-valuenow', '50');

  frames.advance(20);
  expect(Number(meter().getAttribute('aria-valuenow'))).toBeGreaterThan(50);
});
```

- The mount fakes only `setTimeout` and `clearTimeout`. Do not call `vi.useFakeTimers()` yourself.
- Do not use `findBy*` or `waitFor`: they wait on the timers the mount has stopped. Everything answers at once,
  except the sound starting (`startSound` waits; after a first tap on the island, `await settle()`) and the end of a trip (`frames.advance(TRIP)`, then `await settle()`).
- Start near the moment: a saved meter of `0.999` and five kinds of grown plants fill it in under a second.

### The sound on its own

```ts
it('says so when the sound cannot start, and Play tries again', async () => {
  const { user, sound } = await mountPage();
  sound.broken = true;

  await tapIsland(user);
  await settle();

  expect(screen.getByText('Audio could not start')).toBeVisible();
  // ...
```

## 5. Finding and using things

```ts
screen.getByRole('navigation', { name: 'Seeds' }); // the tray; each seed is a button named for it
screen.getByRole('button', { name: 'More controls' }); // opens the sheet: dialog 'Garden controls'
screen.getByRole('button', { name: 'Glass chime' });
screen.getByRole('dialog', { name: 'Bell flower' }); // the popover: Mute (or Unmute), Reseed, Remove
screen.getByRole('button', { name: 'Pause' }); // or Play, in the sheet
screen.getByRole('button', { name: 'Mute sound' }); // aria-pressed; the sheet's other buttons: Undo plant, Clear garden
slider(/^Tempo/); // also /^Time of day/
screen.getByRole('meter', { name: 'Bloom' }); // aria-valuenow 0..100, aria-valuetext '42% in bloom' or 'In full bloom'
screen.getByRole('region', { name: 'Full bloom' }); // the journey card, named by its heading
screen.getByRole('button', { name: 'Travel to Crystal hollow' }); // the path: the only way on (with Later)
screen.getByRole('button', { name: 'Meadow' }); // a land in the sheet; one not reached is disabled
screen.getByText('Too close to another plant'); // a toast
```

Always act through `user`, never `fireEvent`:

```ts
await user.click(screen.getByRole('button', { name: 'Undo plant' }));
await user.keyboard('{Escape}');
```

Tapping the island plants the chosen seed; tapping the same spot again, after a frame, opens that plant's popover:

```ts
await tapIsland(user);
frames.advance(0.1);
await tapIsland(user);
expect(screen.getByRole('dialog', { name: 'Bell flower' })).toBeVisible();
```

A drag is a pointer held down and moved more than 8 px; it only looks around.

### Gone, or only hidden

Role queries leave out what is hidden; text queries do not. A closed card, popover or sheet is `hidden`, so
`queryByRole` finds nothing:

```ts
expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
expect(screen.getByText('Tap the island to plant')).not.toBeVisible();
```

## 6. The shape of a test

A line on what the file covers, imports, small helpers, then `describe` blocks named for what a person knows ("the
bloom meter", "travelling", "the land picker"). Test names say what a person sees or can do. Each test mounts, acts,
then asserts, with blank lines between:

```ts
it('asks which seed to carry on leaving a land with seeds of its own', async () => {
  const { user, frames } = await mountBegun({
    journey: { current: 'crystal', reached: ['meadow', 'crystal'], meters: { crystal: 1 } },
  });

  await user.click(pathButton('Moon dunes'));
  await user.click(within(card('Carry a seed')).getByRole('button', { name: 'Geode hum' }));
  frames.advance(TRIP);
  await settle();

  expect(landName()).toHaveTextContent('Moon dunes');
  expect(savedJourney().carried).toEqual(['geode']);
});
```

Check that a new test can fail: break a **copy** of the source file and run against that.

A test that shows a real bug which is not being fixed now is written as it should pass and marked `it.fails`, with a
comment that says what is wrong. Never bend the assertion.

## 7. Unit tests (Node)

For the pure rules: `src/game/bloom.ts`, `harmony.ts`, `lands.ts`, `save.ts`, `src/music/scale.ts`, `phrases.ts`.
There is no page: import the real modules. `tests/support/node.ts` gives them the bare `window` two of them ask
about as they load (`matchMedia` in `math.ts`, `devicePixelRatio` in `world/shared.ts`). Storage is stubbed per test
with `vi.stubGlobal('localStorage', ...)`: a map, `undefined`, or one that throws.

A rule goes in once, for every entry, never one test per land or plant type:

```ts
describe.each(LANDS)('in the $name', (land) => {
  it('plays every pentatonic note in the land’s key and steps', () => {
    setScale(land.scale);
    // ...
```

`phrases.test.ts` loops over every type in `TYPES` (deterministic per seed, notes in MIDI 24 to 120 in every land);
`bloom.test.ts` holds the fill-time bounds the owner chose.

## 8. Never

- Build a page by hand, or replace one of the garden's own modules
- Use `fireEvent`, test ids, `findBy*`, `waitFor`, real waiting or your own fake timers
- Use `getBy*` to check that something is absent (it throws): use `queryBy*`
- Read `window.gardenReport()` in an integration test
- Repeat a test for every land or seed: loop over them in one rule
- Bend an assertion to get past a garden bug: write it as it should be, mark it `it.fails`, and report the bug
- Silence a jsdom "not implemented" error: fill the gap in `tests/support/browser.ts`
