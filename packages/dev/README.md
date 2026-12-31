# @flick/dev

Find project components, check source and preview Effect UI screens.

```sh
pnpm exec flick init
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev
```

Register exports under `components` or `icons` in `flick.config.json`. Use `flick find` to search and `flick inspect` for an import.

`flick check --strict` checks source. `flick verify` checks mounted cases in Chrome. `flick render` also writes images.

Requires Node 24.10+, Effect 4.2.1, Vite 8.3.7+ within 8.x and the matching private `@flick/core` archive.
