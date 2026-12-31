# Flick Dev

Find your project's components, check UI and copy, and preview Effect views with local data.

Install alongside `@flick/ui` 0.1.0, Effect 4.2.1 and Vite 8.3.7 or later in the 8.x line. Use Node 24.10+.

```sh
pnpm exec flick init --locale en-US --currency USD
pnpm exec flick inspect Button
pnpm exec flick mock Profile
pnpm exec flick check --strict
pnpm exec flick dev
```

Use the printed local address. Select a case or press `/` to search. With Chrome or Chromium installed, capture a case directly.

```sh
pnpm exec flick render Profile/default --width 390 --height 844 --mode dark
```

Run trusted projects with fictional data. Keep preview modules outside your production imports.

[Catalog](https://github.com/on-lucra/flick/blob/main/docs/catalog.md) · [Editor setup](https://github.com/on-lucra/flick/blob/main/docs/guard.md) · [Previews](https://github.com/on-lucra/flick/blob/main/docs/previews.md) · [Rendering](https://github.com/on-lucra/flick/blob/main/docs/rendering.md)
