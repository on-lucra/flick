# Theming

Import `@flick/ui/styles.css` for the default theme. Each project can replace just the roles it uses.

## Add a project theme

Set `theme` in `flick.config.json`.

```json
{
  "theme": {
    "name": "grove",
    "light": { "accent": "#175636", "onAccent": "#fff" },
    "dark": { "accent": "#91d7a7", "onAccent": "#102a1a" },
    "font": "Allo, Allo Fallback, ui-rounded, system-ui, sans-serif",
    "typography": { "display": 32, "poster": 80, "displayWeight": 725 },
    "controlShape": "pill",
    "radius": 6,
    "density": "compact"
  }
}
```

Run `flick theme` at the project root. Import the generated file after the base stylesheet in both app and preview entries.

```ts
import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import "../flick.theme.css"
```

The default stack starts with Allo. The examples, preview shell and starter import its [local variable face](ART.md#allo), a size-adjusted fallback and system Arabic faces. For a different typeface, set `font` and omit the Allo stylesheet. Set `display` separately only when headlines need a second family.

Base and project styles use `@layer flick`. Run `flick theme --check` in CI to catch stale output. Custom builds can call `compileTheme(theme)` from `@flick/ui/theme`.

## Pick a scope

Set the project before mount with `<html data-flick-theme="grove">`, or scope it to a screen.

```ts
Screen(h, { theme: "grove", mode: "dark", dir: "rtl" }, content)
```

`Screen` sets `data-flick`. Theme, mode and direction inherit independently. A named `data-flick-theme` starts from Flick defaults, so neighboring or nested projects can leave roles out safely. Use `data-flick-theme="flick"` to restore defaults unless a project uses that name.

`data-flick-mode` accepts `light`, `dark` or `system`. The default follows the device. Browsers without CSS `light-dark()` use the light palette.

## Choose values

| Key                       | Values                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `name`                    | 1–48 lowercase letters, digits or hyphens. Start with a letter.                                                 |
| `light`, `dark`           | Partial palettes of opaque `#rgb` or `#rrggbb` colors                                                           |
| `font`, `display`, `mono` | Family stacks up to 256 characters. Display inherits the body font. Mono defaults to `ui-monospace, monospace`. |
| `typography`              | Optional sizes and weights from the scale below                                                                 |
| `radius`                  | 0–32, converted to rem against a 16px base                                                                      |
| `controlShape`            | `pill` by default for actions. `rounded` follows the project radius. Fields and tabs keep their shared corners.                                |
| `density`                 | `compact`, `regular` or `relaxed`. Coarse pointers get at least 2.75rem controls.                               |
| `motion`                  | `system` or `reduced`. Device requests for less motion always win.                                              |

## Type scale

Set any subset of `theme.typography`. The six resolved sizes must increase strictly in the order below. Use whole numbers from 12 to 256. Flick converts sizes to rem to respect browser text scaling.

| Size      | Default | Variable            |
| --------- | ------: | ------------------- |
| `caption` |      13 | `--fl-type-xs`      |
| `label`   |      14 | `--fl-type-sm`      |
| `body`    |      16 | `--fl-type-body`    |
| `title`   |      20 | `--fl-type-title`   |
| `display` |      30 | `--fl-type-display` |
| `poster`  |      72 | `--fl-type-poster`  |

Weights accept integers from 100 to 900. Defaults are `bodyWeight` 440, `labelWeight` 590 and `displayWeight` 720. Use `--fl-weight-body`, `--fl-weight-label` and `--fl-weight-display` with `--fl-font`, `--fl-display` or `--fl-mono`.

## Shared styles

Use these variables in custom views. A named theme recomputes the full set. A nested screen can switch modes without changing the project.

| Role                                  | CSS variables                                                  |
| ------------------------------------- | -------------------------------------------------------------- |
| Decorative edges and field boundaries | `--fl-edge`, `--fl-field-line`                                 |
| Button shape                          | `--fl-radius-action`                                           |
| Fields, selects and tabs | `--fl-radius-field`, `--fl-field-pad`, `--fl-inset` |
| Inner corners, controls and cards     | `--fl-radius-inset`, `--fl-radius-control`, `--fl-radius-card` |
| Complete box shadows                  | `--fl-shadow-control`, `--fl-shadow-card`                      |

The default 14px radius gives 12px field corners and 22px cards. Inputs use the same inset fill as tabs. Their normal state has no border. Use `radius: 0` with `controlShape: "rounded"` for square corners. Higher contrast strengthens edges. Forced colors use system roles and remove shadows.

## Contrast

Flick checks both resolved palettes using WCAG relative luminance in linear sRGB. The ratio is `(lighter + 0.05) / (darker + 0.05)`.

- `text`, `muted`, `accent`, `danger`, `positive` and `warning` need 4.5:1 on `canvas`, `surface` and `inset`. `focus` needs 3:1.
- The theme derives a 3:1 edge for checkboxes, radios and other controls that need a boundary.
- `onAccent` needs 4.5:1 on `accent`. Destructive actions use whichever of black or white contrasts more with `danger`.

## Decorative color

Each palette accepts six optional swatches. Use `blue`, `pink`, `violet`, `orange`, `green` or `yellow` on [icons](icons.md), or reference variables such as `--fl-blue`. Bright colors like yellow work best on decorative marks. Check contrast separately when the mark identifies an action.

Custom swatches have no contrast check. Keep ordinary text and state on semantic roles. Check lettering against its actual background. Keep `line` and `--fl-edge` decorative.
