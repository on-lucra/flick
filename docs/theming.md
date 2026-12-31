# Typography and tokens

Use your own stylesheet and fonts. If you already have design tokens, reference them directly. The guard recognizes project CSS variables.

## Generate optional tokens

Add the groups you want to `flick.config.json`.

```json
{
  "theme": {
    "name": "grove",
    "font": "system-ui, sans-serif",
    "typography": { "body": 16, "title": 21, "display": 30, "bodyWeight": 450 },
    "radius": 12,
    "light": { "text": "#16342c", "canvas": "#ffffff" },
    "dark": { "text": "#f9fbfa", "canvas": "#11221b" }
  }
}
```

Run `pnpm exec flick theme`. Import `flick.theme.css` in your app and preview entries. Check generated files with `pnpm exec flick theme --check`.

```css
:root {
  color-scheme: light dark;
}

.page {
  color: var(--fl-text);
  background: var(--fl-canvas);
  font: var(--fl-weight-body) var(--fl-type-body) / 1.5 var(--fl-font);
}
```

The generated file declares custom properties in `@layer flick` at `:root` and `[data-flick-theme="grove"]`. Omitted values inherit through the CSS cascade. Where a color has two values, `light-dark()` follows the app's `color-scheme`.

To limit variables to a named subtree, call `compileTheme(theme)` from `@flick/core/theme`. Add `{ root: true }` as the second argument for the same scope as the CLI.

## Type scale

| Key | CSS |
| --- | --- |
| `caption`, `label` | `--fl-type-xs`, `--fl-type-sm` |
| `body`, `title`, `display`, `poster` | `--fl-type-body` through `--fl-type-poster` |
| `bodyWeight`, `labelWeight`, `displayWeight` | `--fl-weight-body`, `--fl-weight-label`, `--fl-weight-display` |
| `font`, `display`, `mono` | `--fl-font`, `--fl-display`, `--fl-mono` |

Supplied sizes increase in that order. Enter whole pixels from 12 to 256. The compiler converts them to rem. Weights range from 100 to 900. Family stacks accept up to 256 characters. Load font files in your project.

## Optional groups

- `light` and `dark` accept opaque hex values. A color specified in one mode is shared. The compiler checks the resulting foreground and surface pairs for contrast in both modes. Decorative swatches are separate from text roles.
- `density` supplies spacing and control heights. Choose `compact`, `regular` or `relaxed`.
- `radius` accepts 0–32 pixels. `controlShape` sets rounded or pill-shaped action corners.
- `motion` supplies timing and press tokens. Use `system` or `reduced`. The project stylesheet handles media preferences.

Compare [Hello](../examples/hello/flick.config.json), [Ledger](../examples/ledger/flick.config.json) and [Fieldnotes](../examples/fieldnotes/flick.config.json). The [example stylesheet](../examples/ui/src/theme.css) maps their tokens to surfaces, controls, focus and accessibility preferences.
