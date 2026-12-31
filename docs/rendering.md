# Render a case

Use installed Chrome or Chromium with a trusted [preview](previews.md). From the built workspace, try Ledger.

```sh
cd examples/ledger
pnpm exec flick render Ledger/default --width 390 --height 844 --mode dark
pnpm exec flick render Ledger/empty Ledger/failed --output .flick/states
pnpm exec flick verify --strict --json
```

**Render** audits the mounted view and saves a viewport PNG. **Verify** runs the same checks without writing an image. Omit case names to include every preview.

| Option                | Default                                                                  |
| --------------------- | ------------------------------------------------------------------------ |
| `--output`            | One case uses `.flick/Ledger-default.png`. Batches use `.flick/renders/` |
| `--width`, `--height` | 1200 × 760 CSS pixels at 1×                                              |
| `--mode`, `--locale`  | Light and the project language, falling back to English                  |
| `--motion`            | Motion stays reduced unless enabled                                      |
| `--timeout`           | 15,000 ms per frame                                                      |
| `--browser`           | Discover Chrome or Chromium locally                                      |

Choose a project-relative PNG path for one case or a directory for several. Replacing images outside `.flick/` requires `--force`. Symlinks, dependency folders and version-control directories are rejected.

## Read a finding

Locate issues by preview file, case key and DOM selector. JSON uses zero for line and column because rendered elements have no source span. Scope [exceptions](guard.md) to the preview file and case key.

- Layout checks flag page overflow and clipped text or controls. Scoped scrolling, ellipses and line clamps are intentional.
- Chrome supplies accessible names and disabled state. Flick checks duplicate IDs, broken references, placeholder-only fields and conflicting states. Small standalone targets below 24 × 24 px earn a warning.
- [Copy limits](copy.md) apply to rendered phrases, including dynamic labels. JSON length errors include the role, count, budget and a short excerpt.

Exit **1** means findings blocked the command. Warnings block with `--strict`. Exit **2** means capture or setup failed. Review keyboard behavior, motion, reading order and assistive technology separately.

## Isolation

One temporary browser serves the batch over a private pipe. Each case gets a fresh context. Flick blocks external requests, navigation and downloads. Use synthetic data and local assets. Project code must be trusted.

Capture waits for the selected state, images, fonts and paint. A loading case can declare its spinner ready. Missing or empty views fail. Per-case timing excludes server setup and final browser shutdown.
