# Production size

Run from the checkout after installing dependencies.

```sh
node scripts/build.mjs --packages
node scripts/size.mjs
```

Pass `ledger`, `hello` or `fieldnotes` to check just that app alongside the button builds. Each run replaces `.flick/size.json` with the selected builds, file sizes, module IDs and failures.

## Button cost

Three Vite production builds bundle the same Effect component and browser mount. Pressing Save changes the label and disables the button. Only the button call and imports vary.

| Import                 | Minified JS |  Gzip JS | Added gzip JS |
| ---------------------- | ----------: | -------: | ------------: |
| `effect/ui/kit/Button` |   168,174 B | 57,997 B |             — |
| `@flick/ui`            |   168,817 B | 58,237 B |         240 B |
| `@flick/ui/button`     |   168,817 B | 58,237 B |         240 B |

The combined `@flick/ui/styles.css` measured **41,784 B minified and 8,556 B gzip**. It includes the default theme and every control. The app builds also include project themes and local styles.

This 31 December 2026 sample used an Apple M4, macOS 27, Node 24.17.0, Vite 8.4.6 and Effect 4.2.1. Each figure measures one build.

The first build used 4,771 B of compressed CSS. The current release adds 3,785 B, exceeding the 2 KiB growth target by 1,737 B. It has 3,732 B of headroom under the 12 KiB hard cap.

## Optional imports

| Consumer | Minified JS | Gzip JS | Gzip limit |
| --- | ---: | ---: | ---: |
| Money | 2,979 B | 1,432 B | 1,536 B |
| Locale helpers | 4,684 B | 2,018 B | 3,072 B |
| Icon and one arrow | 1,162 B | 633 B | 1,024 B |

The optional [Allo subset](ART.md#allo) is 87,932 B of WOFF2 against a 102,400 B limit. The [consumer check](distribution.md) verifies the bundled font matches the source and includes the license in the archive.

## Full examples

| Production app | Gzip JS | Gzip CSS | Modules |
| --- | ---: | ---: | ---: |
| Hello | 74,991 B | 10,199 B | 145 |
| Fieldnotes | 75,220 B | 10,336 B | 144 |
| Ledger | 97,337 B | 10,642 B | 173 |

Totals include Effect and the project theme. The [runtime budget](../scripts/size.mjs) reports images and fonts separately. Ledger's local CSS went from 629 to 404 lines as controls and composition moved into Flick.

## Checks

- Each Flick button must add less than 5 KiB of gzip JS. The named import must retain no extra modules over the button subpath.
- Combined library CSS must stay at or below 12 KiB gzip.
- The production builds must include the browser host and kit button. Flick builds must also retain the public button and stylesheet.
- Each app may bundle its own files, the UI distribution, one Effect runtime and Vite's browser helpers. The inspector rejects other dependencies, unresolved imports and development modules, including lazy chunks.

The inspector checks Effect testing code, development tools and Flick's theme compiler. It detects previews and fixtures by filename. It cannot recognize mock data copied into application code.

## Reading the report

Inspect `apps.ledger`, `apps.fieldnotes` and `apps.hello`. Each uses its real HTML entry. Each `files` list includes HTML and assets such as Fieldnotes' WebP image.

The script compresses each emitted file separately with Node's default gzip settings. JS and CSS totals include all chunks. Actual transfer depends on compression, caching and which chunks the browser requests.
