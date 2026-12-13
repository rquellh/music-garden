# Music Garden

Strict TypeScript, Vite, three.js and Tone.js. `DEVELOPING.md` covers running and checking, and `README.md` is for visitors.
It began as a single-file prototype (`music-mocks/garden/index.html`) and is a faithful port of it: same look, sound and
behaviour.

## Files

- `index.html`: the page's markup and styles (the 400 px layout and reduced-motion rules live here)
- `src/app.ts`: builds everything, wires the controls, starts the sound on the first tap, runs the frame loop
- `src/types.ts`: the shapes the modules hand each other, such as `Plant`, `Phrase`, `PlantAudio` and `Burst`
- `src/math.ts`, `src/must.ts`, `src/tube.ts`: small helpers, the seeded random source, `reduced` (motion), tapered tubes
- `src/music/`: `scale.ts` (pentatonic, pad chords), `phrases.ts` (each plant's loop from its seed), `voices.ts` (one synth a
  type), `mixer.ts` (buses, delay, reverb, levels), `player.ts` (plays phrases on the transport), `transport.ts` (start, play,
  tempo, volume)
- `src/plants/`: `common.ts` (the shared plant shader and `PlantKind`), one file a type (`bell`, `moss`, `reed`, `drum`,
  `vine`), `kinds.ts`, `catalog.ts` (names, colours, the 16-plant limit), `garden.ts` (planting, growing, wilting)
- `src/world/`: `stage.ts` (renderer, camera, controls, bloom), `sky.ts`, `lights.ts`, `island.ts` (with roots), `rocks.ts`,
  `fireflies.ts` (fireflies and spark bursts), `rings.ts`, `timeOfDay.ts`, `shared.ts` (clock and fog uniforms)
- `src/ui/`: `tray.ts`, `panel.ts`, `popover.ts`, `overlay.ts`, `toast.ts`, `pointer.ts` (tap to plant or select, drag to look)

## Rules

- Everything is TypeScript: no JavaScript files. `npm run lint`, `npm run format:check`, `npm run typecheck` and
  `npm run build` must be clean, without suppressions. Every rule in Cloudflare's preset is on. Where a list lookup cannot
  miss, use `must(list[i])`, not `list[i]!`.
- Pinned exactly: `three` 0.160.0 (with `@types/three` 0.160.0) and `tone` 14.8.49. A newer one could change the look or
  sound. Addons come from `three/addons/...`. Tone is imported by name (`import { Synth } from 'tone'`), as the linter
  forbids `import * as`.
- Plants are built from seeded random numbers: keep the order of `rng()` calls, or every saved seed grows differently. The
  moss chord order uses `Array.prototype.sort` with a random comparator; `toSorted` compares in another order.
- Notes are scheduled with the time the transport passes in, from a microtask just after its callback (see `player.ts`).

## Look

Cosy, glowing night garden on a floating island; soft bloom; the r147 prototype's colours. To keep them on r160
(`world/stage.ts`): colour management off, linear output (no sRGB encode), no tone mapping, 8-bit composer targets, light
intensities times `LIGHT_SCALE` (PI), and lit materials wrapped in `legacyLit` (old distance falloff). Plant, sky and
point shaders are hand-written `ShaderMaterial`s. Reduced motion: no auto-rotate, no island bob, little sway.

## Running

Runs locally at http://localhost:8001 (window-seat uses 8000). Commands are in `DEVELOPING.md`.
