# Developing Music Garden

This is how to run, test, check, and build the site. The [README](README.md) says what it is.

## Run it

You need Node 24 or newer and npm. Run this once:

```sh
npm install
```

Then:

```sh
npm start
```

and open http://localhost:8001.

## Test and check it

The browser tests need Google Chrome (they use the installed one; there is nothing to download).

```sh
npm test              # unit and integration tests: seconds
npm run test:watch    # the same, again on every change
npm run test:e2e      # real Chrome, desktop and phone, on its own server at port 8023
npm run test:all      # all of them
npm run typecheck     # tsc, strict
npm run lint          # oxlint, with Cloudflare's anti-slop rules
npm run format        # oxfmt; format:check only checks
npm run build         # type-check and build into dist/
```

`dist/` works from any folder (Vite's `base` is `./`). To look at the build, run `npx vite preview` and open
http://localhost:8001.

The tests are in `tests/`: `unit` (the meter, harmony, journey, saving, scales and phrases, in Node), `integration`
(the real page in jsdom, with only the picture, sound and clock replaced) and `e2e` (Playwright, reading
`window.gardenReport()`). Reports and traces go to `tests/out/`. The skills in `.claude/skills/` (`test-planning`,
`vitest-testing`, `e2e-testing`) say what to test where, and how.
