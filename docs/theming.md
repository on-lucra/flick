# Theming

Import `@flick/ui/styles.css` for neutral defaults. Each project can replace just the roles it uses.

## Add a project theme

Set `theme` in `flick.config.json`.

```json
{
  "theme": {
    "name": "grove",
    "light": { "accent": "#175636", "onAccent": "#fff" },
    "dark": { "accent": "#91d7a7", "onAccent": "#102a1a" },
    "radius": 6,
    "density": "compact"
  }
}
```

Run `flick theme` at the project root. Import the generated file after the base stylesheet in both app and preview entries.

```ts
import "@flick/ui/styles.css"
import "../flick.theme.css"
```

Both files use `@layer flick`. Use `flick theme --check` in CI to catch stale output. Custom build steps can call `compileTheme(theme)` from `@flick/ui/theme`.

## Pick a scope

Set the project before mount with `<html data-flick-theme="grove">`, or scope it to a screen.

```ts
Screen(h, { theme: "grove", mode: "dark", dir: "rtl" }, content)
```

`Screen` sets `data-flick`. Theme, mode and direction inherit independently. A named `data-flick-theme` starts from Flick defaults, so neighboring or nested projects can leave roles out safely. Use `data-flick-theme="flick"` to restore defaults unless a project uses that name.

`data-flick-mode` accepts `light`, `dark` or `system`. The default follows the device. Browsers without CSS `light-dark()` use the light palette.

## Choose values

| Key               | Values                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------- |
| `name`            | 1–48 lowercase letters, digits or hyphens. Start with a letter.                        |
| `light`, `dark`   | Partial palettes of opaque `#rgb` or `#rrggbb` colors                                  |
| `font`, `display` | Comma-separated family names, up to 256 characters. Display defaults to the body font. |
| `radius`          | 0–32, converted to rem against a 16px base                                             |
| `density`         | `compact`, `regular` or `relaxed`. Coarse pointers get at least 2.75rem controls.      |
| `motion`          | `system` or `reduced`. Device requests for less motion always win.                     |

## Use the shared styles

Use these variables in custom views. A named theme recomputes the full set. A nested screen can switch modes without changing the project.

| Role                                  | CSS variables                                                                            |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| Decorative edges and field boundaries | `--fl-edge`, `--fl-field-line`                                                           |
| Inner corners, controls and cards     | `--fl-radius-inset`, `--fl-radius-control`, `--fl-radius-card`                           |
| Complete box shadows                  | `--fl-shadow-control`, `--fl-shadow-card`                                                |
| Type sizes, smallest first            | `--fl-type-xs`, `--fl-type-sm`, `--fl-type-body`, `--fl-type-title`, `--fl-type-display` |

The default 8px radius gives 6px inset corners and 16px cards. Set `radius` to zero for square corners throughout. Higher contrast strengthens edges. Forced colors use system roles and remove shadows.

## Contrast

Flick checks both resolved palettes using WCAG relative luminance in linear sRGB. The ratio is `(lighter + 0.05) / (darker + 0.05)`.

- `text`, `muted`, `accent`, `danger`, `positive` and `warning` need 4.5:1 on `canvas`, `surface` and `inset`. `focus` needs 3:1.
- Flick blends `muted` toward `surface` until the field border reaches the 3:1 limit on any of those backgrounds.
- `onAccent` needs 4.5:1 on `accent`. Destructive actions use whichever of black or white contrasts more with `danger`.

Keep `line` and `--fl-edge` decorative. Check custom pairings, transparency, image backgrounds and interaction states in the rendered UI.
