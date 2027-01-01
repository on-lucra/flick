# @flick/dev

Preview local screens, check composition and lint UI code.

```sh
pnpm exec flick init
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev --case Profile/default
```

Your `Profile` export can mount a screen in the provided element. Effect UI cases also work. A project catalog is optional.

Use `flick check --strict` for source. Press `Shift I` for live review. Run `flick verify` for mounted cases in Chrome or `flick render --critique` for images and hierarchy cues.

Requires Node 24.10+ and the matching private `@flick/core` archive. Previews use Vite 8.3.7+ within 8.x. The optional Effect UI adapter uses Effect 4.2.1.

Flick’s code uses the MIT License. The Relative Design icons in `dist/preview/relative.svg` are excluded from the MIT grant.
