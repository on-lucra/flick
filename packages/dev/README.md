# @flick/dev

Find approved layouts and components, lint UI code and preview real screens locally.

```sh
pnpm exec flick init
pnpm exec flick brief "edit an email"
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev --case Profile/default
```

Register `components`, `icons` and `design.patterns` in `flick.config.json`. Your `Profile` export can mount a screen in the provided element. Effect UI cases also work.

Use `flick check --strict` for source. Press `Shift I` in the workbench for live findings. Run `flick verify` for mounted cases in Chrome. `flick render` also writes images.

Requires Node 24.10+ and the matching private `@flick/core` archive. Previews use Vite 8.3.7+ within 8.x. The optional Effect UI adapter uses Effect 4.2.1.
