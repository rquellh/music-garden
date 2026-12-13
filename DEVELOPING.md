# Developing Music Garden

This is how to run, check, and build the site. The [README](README.md) says what it is.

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

## Check it

```sh
npm run typecheck     # tsc, strict
npm run lint          # oxlint, with Cloudflare's anti-slop rules
npm run format        # oxfmt; format:check only checks
npm run build         # type-check and build into dist/
```

`dist/` works from any folder (Vite's `base` is `./`). To look at the build, run `npx vite preview` and open
http://localhost:8001.
