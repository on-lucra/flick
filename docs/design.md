# Composition and hierarchy

Mount a [preview](previews.md) and open **Live review** with **Shift I**. Flick measures the rendered interface locally. An empty `flick.config.json` object works. There is no setup step for layout patterns.

## What looks out of place?

Suppose five rows put the name before the caption. A sixth swaps them. Flick highlights the odd row and shows the order used by its neighbors. It can also spot a label 3px from another field and 35px from its own, even on a screen with no repeated rows.

| Evidence | What Flick flags |
| --- | --- |
| Field links and visible label text | A different control sits much closer on the same axis. |
| Text size, weight and contrast | Supporting copy overpowers the adjacent heading. |
| Button fills, type and proximity | Two actions in a decision have similar prominence. |
| Text ink and SVG bounds | An icon drifts from its caption or a count floats above a heading. |
| Borders and geometry | Two matching frames enclose the same content. |
| Repeated groups | One group changes the order, inset or gap used by its peers. |

### How comparison works

Flick reads visible roles in layout order, including right-to-left rows. It groups small subtrees and compares adjacent pairs or triples of roles. A change to one caption or an extra trailing action can leave the rest of a row comparable. Padding and gap checks use the complete role sequence.

Within a view, at least three siblings must agree on a comparable structure. A unique variation needs a two-thirds majority behind the alternative. Across a `verify` or `render` batch, the threshold rises to four comparable screens and a three-quarters majority. States sharing a preview file and screen name get one vote together. Conflicting states abstain. Comparisons last for that run only.

Ambiguous wrapping, complex backgrounds and multiline text can prevent individual measurements. Small, deliberate differences can pass. A repeated mistake can look consistent. Treat these [warnings](guard.md) as prompts to inspect the screen. Only an explicit rule can decide a project preference.

## Review the result

```sh
pnpm flick render Controls/editor --root examples/ledger --critique
```

Open the PNG and check what draws attention. The review points to the largest type and, when measurable, the button whose fill contrasts most with its backdrop. The ratio compares the button surface to its surroundings. Text legibility needs a separate check.

In the workbench, select a measurement to locate it. The CLI also accepts `verify --critique --json`. These observations never affect the exit status.

## Optional project examples

If your project links examples, search them before writing UI. From this checkout, try

```sh
pnpm flick brief "edit an email" --root examples/ledger
pnpm ledger --case Controls/editor
```

The [Ledger brief](../examples/ledger/flick.config.json) points to the [editor](../examples/ledger/src/catalog-editor.ts), its fields and its save, undo and error states. A search for the same words in another project uses that project’s settings.

### Link an example

Add a `design` section to `flick.config.json`. Start with a [real preview](previews.md) and [registered exports](catalog.md). Keep the file in version control.

```json
{
  "design": {
    "guidance": ["Use one primary action per form."],
    "patterns": [
      {
        "name": "Edit a profile",
        "file": "src/Profile.ts",
        "preview": "Profile/default",
        "states": ["Profile/invalid", "Profile/saved"],
        "keywords": ["settings", "form"],
        "components": ["TextField", "Button"],
        "guidance": ["Show errors after blur or submit."],
        "checks": [
          { "kind": "require", "selector": "form button[type=submit]" },
          { "kind": "font-size", "selector": "h1", "min": 1.25, "max": 1.75 },
          {
            "kind": "align",
            "within": "label:has(svg)",
            "selector": ".label-text, svg",
            "ink": true,
            "tolerance": 2,
            "hint": "Center the mark on the label text."
          }
        ]
      }
    ]
  }
}
```

Only `name` and `preview` are required for each layout. Use `file` for the source you want people to read. It must exist in the project’s configured sources. Component names and roles resolve to the project’s chosen implementations. The preview server checks case IDs during discovery.

`flick brief` matches names, case IDs, keywords and component names. It returns up to three layouts. Add `--json` for component examples, constraints and the complete rules for the matches. Searching and linting read local files without importing your app.

## Make a decision enforceable

`guidance` is advice. Put measurable requirements in `checks`. Project checks apply to every case. A pattern’s checks apply to its main preview and listed states. Choose selectors shared by those states.

| Kind | What Flick measures |
| --- | --- |
| `require` | At least one visible match in each group. A missing group also fails. |
| `avoid` | No visible match, such as a second toolbar or a superscript count. |
| `align` | Centers along `y` by default, or `x`. The default tolerance is 2 CSS pixels. |
| `gap` | Distance between adjacent peers in a row or column. Defaults to `y`. |
| `size` | Width on `x` or height on `y`. Set the axis explicitly. |
| `font-size` | Computed size in rem, relative to the current root size. |

Use `selector` for the parts to inspect and `within` to repeat a check in each matching group. Set `min`, `max` or both for a gap, size or font size. Distances use CSS pixels. A `hint` can point to the right token or component.

For optical alignment, `ink: true` measures single-line text in its actual font and SVG geometry in screen coordinates. Use a single text run and the SVG itself. Wrapped or transformed text may be unmeasurable. Flick reports skipped measurements and `--strict` fails on them.

Each kind has a [rule](guard.md) such as `design-align` or `design-font-size`. Findings are warnings by default. Review a finding with `Shift I` in `flick dev` or run `flick verify --strict`. Restart the workbench after editing project settings.
