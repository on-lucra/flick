# Production size

Run from the checkout after installing dependencies.

```sh
node scripts/build.mjs --packages
node scripts/size.mjs
```

Pass `ledger` or `fieldnotes` to check just that app alongside the button builds. Each run replaces `.flick/size.json` with the selected builds, file sizes, module IDs and failures.

## Button cost

Three Vite production builds bundle the same Effect component and browser mount. Pressing Save changes the label and disables the button. Only the button call and imports vary.

| Import                 | Minified JS |  Gzip JS | Added gzip JS |
| ---------------------- | ----------: | -------: | ------------: |
| `effect/ui/kit/Button` |   168,174 B | 57,997 B |             — |
| `@flick/ui`            |   168,760 B | 58,218 B |         221 B |
| `@flick/ui/button`     |   168,760 B | 58,218 B |         221 B |

The combined `@flick/ui/styles.css` measured **19,579 B minified and 4,771 B gzip**. It includes the default theme and every control. The app builds also include project themes and local styles.

This 31 December 2026 sample used an Apple M4, macOS 27, Node 24.17.0, Vite 8.4.6 and Effect 4.2.1. Each figure measures one build.

## Checks

- Each Flick button must add less than 5 KiB of gzip JS. The named import must retain no extra modules over the button subpath.
- Combined library CSS must stay at or below 12 KiB gzip.
- The production builds must include the browser host and kit button. Flick builds must also retain the public button and stylesheet.
- Each app may bundle its own files, the UI distribution, one Effect runtime and Vite's browser helpers. The inspector rejects other dependencies, unresolved imports and development modules, including lazy chunks.

The inspector checks Effect testing code, development tools and Flick's theme compiler. It detects previews and fixtures by filename. It cannot recognize mock data copied into application code.

## Reading the report

For Ledger and Fieldnotes, inspect `apps.ledger` and `apps.fieldnotes`. Both use the real HTML entry. Each `files` list includes HTML and assets such as Fieldnotes' WebP image.

The script compresses each emitted file separately with Node's default gzip settings. JS and CSS totals include all chunks. Actual transfer depends on compression, caching and which chunks the browser requests.
