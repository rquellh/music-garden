---
name: e2e-testing
description: Expert at writing, debugging, running, and fixing the Playwright E2E (browser) tests for Music garden. Use when the user asks about E2E or browser tests, Playwright, specs, page objects, data-testid attributes, gardenReport() (the state report the page exposes for tests), starting a test from a saved journey, debugging a browser test failure, or running the E2E suite. Applies this project's browser testing standards with strict enforcement.
allowed-tools: Read, Edit, Write, Glob, Grep, Bash(npm run test:e2e*), Bash(npx playwright test*), TodoWrite
---

# E2E Testing Skill - Music garden

You are an expert Playwright test engineer for Music garden. You write, debug, run, and fix E2E tests following
strict best practices.

Music garden is a static site in TypeScript, built with Vite: a floating island drawn with three.js, a seed tray with
a More button that opens a sheet of controls, and a bloom meter, heard through Tone.js. Tests drive the installed Google Chrome, with its GPU (in
software where there is none), in two projects: `desktop` (1280x800) and `phone` (Pixel 7). Almost everything is
drawn or heard, so tests read it from the **state report**, `window.gardenReport()`, never from pixels.

**Scope:** how to write E2E tests. For **what** to test at which layer, use `test-planning`. For Vitest, use
`vitest-testing`. There is no sound test project: the mix is judged by ear.

Every E2E test is slow and must earn its place.

---

## 1. Test IDs

Find elements by `data-testid`. The markup is in `index.html`. If one is missing, add it there first, as an
**attribute-only** change: never change text, ids, classes, structure, or styles to add one.

Pattern: `{component}` or `{component}-{element}`.

| Part             | Test ids                                                                                                                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The view         | `island` (the canvas), `hint` (Tap the island to plant), `toast`                                                                                                                         |
| The meter        | `meter`, and the path above it: `path`, `path-travel`, `path-later`                                                                                                                      |
| The tray         | `tray`, `tray-seeds` (the row that scrolls), `tray-{type}` (`bell`, `moss`, `reed`, `drum`, `vine`, `chime`, `geode`, `cactus`, `lily`), `more`                                          |
| The popover      | `popover`, `popover-mute`, `popover-reseed`, `popover-remove`                                                                                                                            |
| The sheet        | `sheet`, `sheet-scrim` (phone), `sheet-close`, `land-name`, `sheet-play`, `sheet-undo`, `sheet-tempo`, `sheet-tod`, `sheet-mute`, `lands`, `lands-{meadow,crystal,dunes}`, `sheet-clear` |
| The journey card | `journey`, `journey-carry` (its seed buttons are made by `src/ui/journey.ts`: find them by role inside it), `journey-close`                                                              |

```html
<button id="more-btn" data-testid="more" class="icon-btn" type="button" aria-label="More controls">
```

---

## 2. Page Objects

Page objects hold **locators, and methods of 4+ lines**. Tests call Playwright on the locators directly.

| Page object   | Part                                                  | Methods                                                  |
| ------------- | ----------------------------------------------------- | -------------------------------------------------------- |
| `GardenPage`  | the page, the island, hint, tray, popover, sheet      | `remember()`, `waitForLoad()`, `report()`, `tapIsland()` |
| `JourneyPage` | land name, meter, path, journey card, lands, `travel` | (locators only)                                          |

```typescript
/** The scripts have run and the island waits, bare and silent, for the first tap. */
async waitForLoad(): Promise<void> {
  await expect(this.tray).toBeVisible();
  await this.page.waitForFunction(() => typeof window.gardenReport === 'function');
  const report = await this.report();
  expect(report.plants, 'the plants before the first tap').toEqual([]);
  expect(report.playing, 'the sound before the first tap').toBe(false);
}
```

- No wrappers for simple actions (`openSheet()`), and no `goto()` methods.
- `report()` is the one short method, because every spec needs it.
- `tapIsland(across, down)` clicks the canvas that far from the middle of the view, as shares of its width and
  height. The middle is always on the island; keep within about 0.15 of it, so a phone's smaller island is hit too.
- Keep every locator, used or not: they list the test ids there are.

---

## 3. Specs

1. **Page objects for all elements** - never `getByTestId()`, `getByRole()` or `locator()` in a spec
2. **`test.step()` around actions and checks**, named in plain words
3. **`{ test, expect }` from `./fixtures.ts`, and the `sitePage` fixture**
4. **`URLS` for addresses, `JOURNEYS` for saved journeys**, and `waitForLoad()` after every `goto`
5. **One journey per test**

`tests/e2e/journey.test.ts`:

```typescript
test('from a meadow in full bloom to the crystal hollow', async ({ sitePage }) => {
  const gardenPage = new GardenPage(sitePage);
  const journeyPage = new JourneyPage(sitePage);

  await test.step('Come back to a meadow in full bloom: one path leads on', async () => {
    await gardenPage.remember(JOURNEYS.MEADOW_BLOOMED);
    await sitePage.goto(URLS.GARDEN);
    await gardenPage.waitForLoad();
    await expect(journeyPage.pathTravel).toHaveText('Travel to Crystal hollow');
    await expect(journeyPage.travel).toHaveCount(1);
  });

  await test.step('Plant a seed, which starts the sound, then follow the path', async () => {
    await gardenPage.tapIsland();
    await journeyPage.pathTravel.click();
  });

  await test.step('Arrive in the crystal hollow: a bare island with seeds of its own', async () => {
    await expect(journeyPage.card).toContainText('Crystal hollow');
    expect(await gardenPage.report()).toMatchObject({ land: 'crystal', plants: [], meter: 0 });
  });
});
```

**One screen only**, with the reason:

```typescript
test.skip(({ isMobile }) => !isMobile, 'These are the checks for a small screen.');
```

### Errors fail the test

`sitePage` fails a test on any console error or uncaught error. If a test logs one, the garden has a bug: fix or
report it. The only exception is an error the test causes on purpose, allowed as narrowly as possible at the top of
that spec with `test.use({ allowedErrors: [/^console error: .../] })`.

---

## 4. Starting Places

The garden has no addresses of its own: every test opens `URLS.GARDEN` (`./`). Where it starts comes from the
journey saved by an earlier visit, which a test puts in storage before the page loads (`tests/e2e/vars.ts`):

```typescript
await gardenPage.remember(JOURNEYS.MEADOW_BLOOMED); // before goto
await sitePage.goto(URLS.GARDEN);
```

| Journey          | Where the garden starts                                                       |
| ---------------- | ----------------------------------------------------------------------------- |
| (none)           | A first visit: a bare meadow, empty meter, the hint to plant shown            |
| `MEADOW_BLOOMED` | The meadow in full bloom (meter 1), so the path to the crystal hollow is open |
| `IN_CRYSTAL`     | Just arrived in the crystal hollow: seven seeds in the tray                   |

A journey is a `Journey` from `src/game/save.ts`, kept under `music-garden:journey:v1`. Add one to `JOURNEYS` rather
than adding an address to the page. `remember()` uses `addInitScript`, so it puts the journey back on every load of
that page, reloads included. There is no cover: the first tap on the island (or the tray, or More) starts the sound,
as the browser allows sound only after one.

Do not wait in Chrome for plants to grow (30 s) or a meter to fill: start from a saved meter instead. Filling the
meter from grown plants is owned by the integration tests, which draw the frames in no time.

---

## 5. The State Report

`window.gardenReport()` is built in `src/report.ts` (type `GardenReport`) and set up in `src/app.ts`:

| Field       | Value                                                                       |
| ----------- | --------------------------------------------------------------------------- |
| `land`      | `meadow`, `crystal`, `dunes`: where the garden grows now                    |
| `reached`   | every land reached, in order                                                |
| `meter`     | this land's bloom meter, 0 to 1                                             |
| `carried`   | the seeds carried from lands left behind                                    |
| `plants`    | `[{ type, mature, muted }]`, oldest first; `mature` once fully grown (30 s) |
| `playing`   | the sound has started and is not paused                                     |
| `tempo`     | beats per minute                                                            |
| `timeOfDay` | 0 (dusk) to 1 (deep night)                                                  |
| `threads`   | how many harmony threads join plants now                                    |

If a test needs something the report cannot say, **add it to the report**. Never read pixels, compare screenshots,
or guess positions. Asking for a report must change nothing.

---

## 6. Waiting

Never sleep, and never use `waitForLoadState`. Wait for an element, or poll the report:

```typescript
await expect.poll(async () => (await gardenPage.report()).playing).toBe(true);
```

Each test gets 60 seconds and each assertion 10. A test that is long by design gets `test.slow()` and a comment.

---

## 7. Files

```
tests/
├── e2e/
│   ├── garden.test.ts         # A first visit: the first tap plants and starts the sound, the hint, a popover
│   ├── journey.test.ts        # From a meadow in full bloom to the crystal hollow (both screens)
│   ├── layout.test.ts         # Nothing scrolls sideways, the seeds scroll past More, the sheet fits (phone)
│   ├── pages/                 # Page objects
│   ├── fixtures.ts            # sitePage, allowedErrors
│   └── vars.ts                # URLS, JOURNEYS
└── out/                       # Reports and traces (git-ignored)
```

---

## 8. Commands

| Command            | Purpose                                                   |
| ------------------ | --------------------------------------------------------- |
| `npm run test:e2e` | The E2E tests, both screens: under a minute - **DEFAULT** |
| `npm run test:all` | Vitest, then every Playwright project                     |

```bash
npx playwright test --project=desktop tests/e2e/garden.test.ts
npx playwright test --project=desktop --project=phone --grep "crystal hollow"
npx playwright show-report tests/out/report
```

The config starts its own Vite server on port 8023 (`reuseExistingServer: false`). Leave port 8001 alone: the owner
uses it. There is no browser to download: never run `npx playwright install`. Keep one worker, since each test needs
the GPU to itself.

When a new test passes, prove it can fail: in a scratch copy, serve a broken version of a source file with
`page.route()`, rather than editing the garden.
