---
name: test-planning
description: Decides which tests to write for a feature or change in Music garden, at which layer (E2E, integration or unit), without testing the same thing twice. Use when planning test coverage for a new seed or land, a change to the bloom meter or the journey, a bug fix or a refactor.
allowed-tools: Read, Glob, Grep
---

# Test planning - Music garden

Decide **what** to test and **where**. For **how**, use `vitest-testing` (integration and unit tests) or `e2e-testing` (Playwright).

Follow the Testing Trophy: [write tests, not too many, mostly integration](https://kentcdodds.com/blog/write-tests).

- The more a test resembles someone using the garden, the more it is worth.
- Replace only the edges (the picture, the sound, the clock), never the garden's own modules.
- Test what a person sees, hears or can do. A refactor should not break tests.
- Coverage is not a target.

## The layers

| Layer                    | Where               | Runs                                        | Sees                                                                 | Cannot see                        |
| ------------------------ | ------------------- | ------------------------------------------- | -------------------------------------------------------------------- | --------------------------------- |
| E2E                      | `tests/e2e`         | Real Chrome with its GPU, desktop and phone | The whole garden, through `window.gardenReport()`                    | How good it looks or sounds       |
| Integration (most tests) | `tests/integration` | Vitest, jsdom                               | The real page and `src/app.ts`, with a fake picture, sound and clock | Anything drawn, heard or laid out |
| Unit                     | `tests/unit`        | Vitest, Node                                | The meter maths, harmony, the journey rules, saving, scales, phrases | The page                          |

There is no sound test yet: how loud and how good the garden sounds is judged by ear. Look is judged by eye. Never
compare screenshots in a test; drawing differs between machines.

## Who owns what

Test a behavior at the cheapest layer that gives confidence, and nowhere else.

| Behavior                                                                                 | Owner       |
| ---------------------------------------------------------------------------------------- | ----------- |
| How fast the bloom meter fills; that it never drains; variety beats duplicates           | Unit        |
| When two plants link in harmony, and how links fade                                      | Unit        |
| Which seeds grow in a land, where a bloom leads, travel and carry rules                  | Unit        |
| What is kept between visits, and what happens when storage is missing or broken          | Unit        |
| A rule every land's scale or every plant type's phrase must keep                         | Unit        |
| What the cover, tray, popover, panel, meter, path, journey card and land picker do       | Integration |
| What the page asks of the sound (start, pause, tempo, volume, a land's scale, the bloom) | Integration |
| The meter filling from grown plants, a full bloom, travelling and carrying, in the page  | Integration |
| A whole visit: begin, plant by tapping the island, travel to the next land               | E2E         |
| The 3D picture really starts, taps really land on the island, no console errors          | E2E         |
| Layout on a phone: nothing scrolls sideways, the tray scrolls, the panel folds away      | E2E         |
| How it looks and sounds                                                                  | By eye, ear |

Signs of overlap: an E2E test checking every control (integration owns it); a test that waits out half a minute of
growth in Chrome (integration draws the frames in no time); one test per plant type or land (loop over all of them
in one rule, with `describe.each`).

## Planning

1. Read the code the change touches, and the tests that already cover it.
2. Break the change into things a person could notice. Give each one an owner from the table.
3. Write the plan:

```
## Test plan: [change]
E2E:          [test - and why nothing cheaper will do]
Integration:  [test]
Unit:         [test]
Not testing:  [what, and why]
```

4. Remove anything tested twice.

## Common changes

- **New seed (plant type):** add it to `PlantType`, `TYPES` and a land's `native`; the unit rules in
  `phrases.test.ts` loop over every type in `TYPES`, so they check it once `ADDED` there says how far above a step's
  note the player reaches. The tray test in `journey.test.ts` names each land's seeds: update the list.
- **New land:** the unit rules in `scale.test.ts` loop over `LANDS`. Add its seeds and its place in the order to
  `lands.test.ts`, and one integration test of travelling there. E2E only if the journey to it differs.
- **Change to the bloom maths:** the fill-time bounds in `bloom.test.ts` say what the owner wants (eight grown plants
  of five kinds: three to five minutes; sixteen of one kind: over ten). Move them only when the owner asks.
- **New control or card:** integration tests for what it shows and does. E2E only if it is part of a journey, or
  its layout on a phone matters.
- **Change to the picture:** usually no test. Look at it. If something can be plainly right or wrong, add it to
  `gardenReport()` and check it in one E2E test.
- **Bug:** one test, at the layer where the bug lives, that fails before the fix. If it cannot be fixed now, mark it
  `it.fails` with a comment saying what is wrong, so it starts failing (and is turned back to `it`) once it is fixed.
- **Refactor:** no new tests. If old ones break, they were testing the wrong thing.

## Known bugs, held by tests

- `tests/integration/begin.test.ts`, `it.fails('counts no plants, with nothing to undo or clear')`: the panel shows
  index.html's "6 of 16 plants" on a bare island, and Undo and Clear are enabled, until the first plant.
