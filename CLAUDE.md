# Music Garden

Strict TypeScript, Vite, three.js and Tone.js. `DEVELOPING.md` covers running and checking, and `README.md` is for visitors.
It began as a single-file prototype (`music-mocks/garden/index.html`). Every land starts with a bare island; mature plants
fill a bloom meter that opens the path to the next land.

## Files

- `index.html`: the page's markup and styles (the 400 px layout and reduced-motion rules live here)
- `src/main.ts`: the entry point. `src/app.ts`: `startApp` builds everything (tests pass fake stage and sound), wires the
  controls, starts the sound on the first tap, runs the frame loop. `src/report.ts`: `window.gardenReport()` for E2E tests
- `src/land.ts`: the lands (meadow, crystal hollow, moon dunes): palette, scale and native seeds. The contract between
  `world/`, `music/` and `game/`
- `src/types.ts`: the shapes the modules hand each other, such as `Plant`, `Phrase`, `PlantAudio` and `Burst`
- `src/math.ts`, `src/must.ts`, `src/tube.ts`: small helpers, the seeded random source, `reduced` (motion), tapered tubes
- `src/game/`: `bloom.ts` (pure meter maths), `harmony.ts` (links between plants whose notes coincide), `lands.ts`
  (progress, travel, carried seeds), `save.ts` (localStorage, key `music-garden:journey:v1`), `game.ts` (ties them together)
- `src/music/`: `scale.ts` (the current land's scale and chords; `setScale`), `phrases.ts` (each plant's loop from its
  seed), `voices.ts` (a few synths a plant, reused), `mixer.ts` (shared reverb, delay, compressor, limiter, ducking, levels),
  `player.ts` (plays phrases on the transport), `transport.ts` (start, play, tempo, volume, `setLand`, `bloom`),
  `lazy.ts` (the stand-in sound `main.ts` uses: Tone is its own chunk, loaded after first paint, audio unlocked inside
  the tap), `engine.ts` (lets `garden.ts` reach the voices without importing Tone)
- `src/plants/`: `common.ts` (the shared plant shader and `PlantKind`; parts can set `sheen`, `translucency`, `flat`),
  `leaf.ts` (curved, cupped strips for leaves, petals and blades), `prewarm.ts` (compiles every plant's shaders when
  idle), one file a type (`bell`, `moss`, `reed`, `drum`,
  `vine`, and the land seeds `chime`, `geode`, `cactus`, `lily`), `kinds.ts`, `catalog.ts` (names, colours, the 16-plant
  limit), `garden.ts` (planting, growing, wilting, maturity)
- `src/world/`: `stage.ts` (renderer, camera, controls, MSAA, bloom, vignette and grade), `quality.ts` (tiers and the
  frame-time governor), `sky.ts`, `lights.ts`, `island.ts` (with roots), `rocks.ts`,
  `fireflies.ts` (fireflies and spark bursts), `rings.ts`, `timeOfDay.ts` (mixes the current land's palette),
  `land.ts` (`createLandLook`: recolours and set pieces a land), `bloomfx.ts` (celebration, path, travel, harmony threads),
  `tint.ts`, `shared.ts` (clock and fog uniforms)
- `src/ui/`: `tray.ts` (icon-only seeds and the ⋯ button), `sheet.ts` (the ⋯ menu: play, undo, tempo, time of day, mute,
  lands, clear), `popover.ts`, `toast.ts`, `journey.ts` (bloom arc, travel pill, land cards), `pointer.ts` (tap to plant
  or select, drag to look)

## Rules

- Everything is TypeScript: no JavaScript files. `npm run lint`, `npm run format:check`, `npm run typecheck` and
  `npm run build` must be clean, without suppressions. Every rule in Cloudflare's preset is on. Where a list lookup cannot
  miss, use `must(list[i])`, not `list[i]!`.
- Pinned exactly: `three` 0.160.0 (with `@types/three` 0.160.0) and `tone` 14.8.49. A newer one could change the look or
  sound. Addons come from `three/addons/...`. Tone is imported by name (`import { Synth } from 'tone'`), as the linter
  forbids `import * as`.
- Plants are built from seeded random numbers: keep the order of `rng()` calls, or every saved seed grows differently. The
  moss chord order uses `Array.prototype.sort` with a random comparator; `toSorted` compares in another order.
- Notes are scheduled at the `time` the transport passes in; visuals and harmony follow through `Tone.Draw` (`player.ts`).
- The bloom meter never drains and there is no way to fail. Variety fills it faster than duplicates.
- Every melodic note goes through `pentaMidi`, so all plants stay in the current land's scale.
- Keep phones quick: nothing in the main chunk imports `tone` at runtime, and when idle the frame loop draws every other
  frame. New look work should fit the quality tiers in `world/quality.ts`.

## Tests

Use the `test-planning` skill to decide what to test, then `vitest-testing` or `e2e-testing` to write it. Commands are in
`DEVELOPING.md`. E2E tests start from a saved journey in localStorage; the page has no test-only addresses.

## Hosting

GitHub Pages, published by `.github/workflows/publish.yml` on every push to `main`. Pull requests run lint, format, Vitest
and Playwright.

## Look

Controls: on screen only the seed tray with one ⋯ button and the bloom meter as a slim arc above it; everything else is
in the ⋯ sheet. No title and no begin screen: the first tap that plants (or any control) starts the sound. One travel
affordance only, the pill above the tray. UI colour is Moss, as custom properties at `:root` in `index.html`: green-black
glass, mint accent `#8fe3b5`. No yellow, amber or peach in the UI; seed icons keep their plants' colours.

Cosy, glowing night garden on a floating island; soft bloom; the r147 prototype's colours. To keep them on r160
(`world/stage.ts`): colour management off, linear output (no sRGB encode), no tone mapping, 8-bit composer targets, light
intensities times `LIGHT_SCALE` (PI), and lit materials wrapped in `legacyLit` (old distance falloff). Plant, sky and
point shaders are hand-written `ShaderMaterial`s. Reduced motion: no auto-rotate, no island bob, little sway.

## Running

Runs locally at http://localhost:8001 (window-seat uses 8000). Commands are in `DEVELOPING.md`.
