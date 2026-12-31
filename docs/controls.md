# Actions and fields

[Example kit](../examples/ui/README.md) · [Register your own components](catalog.md)

Import controls from `@flick/example-ui` and load `@flick/example-ui/styles.css` once. The narrower `@flick/example-ui/button` entry exports the three action helpers.

## Save a draft

The model owns the current text. Each edit sends a message. Handling the form’s submit event lets Enter and the button follow the same path.

```ts
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Button, ButtonGroup, Icon, Stack, TextField } from "@flick/example-ui"
import { undo } from "@flick/example-ui/icons"

const Message = UiSchema.TaggedEnum({
  Edit: { value: Schema.String },
  Save: {},
  Revert: {},
})

export const Title = Html.component({
  name: "Title",
  model: Schema.Struct({ draft: Schema.String, saved: Schema.String, error: Schema.String }),
  message: Message,
}).make({
  init: () => ({ draft: "", saved: "", error: "" }),
  update: {
    Edit: ($, { value }) => $.evolve({ draft: value, error: "" }),
    Save: ($) => {
      const title = $.model.draft.trim()
      return title
        ? $.evolve({ draft: title, saved: title, error: "" })
        : $.evolve({ error: "Enter a title." })
    },
    Revert: ($) => $.evolve({ draft: $.model.saved, error: "" }),
  },
  view: (h, model) =>
    h.form.on("submit", Message.Save()).children(
      Stack(
        h,
        {},
        TextField(h, {
          id: "title",
          label: "Title",
          value: model.draft,
          error: model.error,
          required: true,
          onInput: (value) => Message.Edit({ value }),
        }),
        ButtonGroup(
          h,
          { label: "Draft actions" },
          Button(h, { label: "Save", type: "submit" }),
          Button(h, {
            label: "Revert",
            icon: Icon(h, { glyph: undo, decorative: true }),
            intent: "secondary",
            disabled: model.draft === model.saved,
            onPress: Message.Revert(),
          }),
        ),
        h.span
          .attr("role", "status")
          .children(model.saved && model.saved === model.draft ? "Saved" : ""),
      ),
    ),
})
```

## Choose an action

- `Button` takes a visible `label` and a message in `onPress`. Native `type: "submit"` or `type: "reset"` replaces `onPress`. Update controlled values in the form handler.
- `IconButton` requires both `icon` and `label`. A regular button can also take an icon. Pass [Icon](icons.md) with `decorative: true` so the button label names the action. The slot accepts example glyphs and custom drawings through the same helper.
- For a toggle, supply `pressed` and keep the same name in both states. Put related actions in a labeled `ButtonGroup`. Each keeps its own tab stop.
- Both buttons accept `id`, `size` (`sm` or default `md`) and `intent` (default `primary`, `secondary`, `quiet` or `danger`). Confirm destructive choices with [ConfirmDialog](interactions.md).

`disabled` removes a button from the tab order. `loading` alone keeps focus, shows progress and blocks repeat presses after mount. Keep a status region mounted to announce progress.

Guard pending work in the update too. Other submitters, programmatic submission and a submit button before hydration can bypass click cancellation.

## Choose a field

| Control       | Model and event                        | Options                                                                               |
| ------------- | -------------------------------------- | ------------------------------------------------------------------------------------- |
| `TextField`   | String `value`, `onInput(value)`       | `type` defaults to `text`. Also accepts `email`, `password`, `tel`, `url` and `date`. |
| `TextArea`    | String `value`, `onInput(value)`       | `rows` defaults to four.                                                              |
| `SearchField` | String `value`, `onInput(value)`       | Native search behavior and a decorative magnifier.                                    |
| `Select`      | String `value`, `onChange(value)`      | Native menu of `options`.                                                             |
| `RadioGroup`  | String `value`, `onChange(value)`      | Arrow keys move between available options. The group’s `name` defaults to its `id`.   |
| `Checkbox`    | Boolean `checked`, `onChange(checked)` | Space checks or clears the box.                                                       |
| `Switch`      | Boolean `checked`, `onChange(checked)` | Space toggles a setting. The thumb follows text direction.                            |

Give every field a unique, stable `id` without spaces and a short `label`. Supply `name` to include the control in form data. Disabled fields skip validation and submission.

`required` invokes browser validation. Both `hint` and `error` remain associated with the input. A nonempty error marks the field invalid and adds an alert. Enforce custom validation in the update.

Text controls accept `autoComplete` and `placeholder`. A date value uses `YYYY-MM-DD` or an empty string. The browser chooses its presentation.

To focus a newly opened editor, declare `const title = Html.ref("Title", "input")` once. Pass `ref: title` to `TextField` or `SearchField` and run `HtmlCommand.focus(title, () => Component.noop)` when opening the editor. The ref targets the native input.

Text controls, `Select` and `RadioGroup` accept `hideLabel` when nearby content already identifies the field. The native label or legend remains available to assistive technology.

## Type the choices

Supply distinct option values and a matching model value. Inline options or an array declared `as const` preserve the literal union in `onChange`.

A closed `Select` wraps the selected label at narrow widths. The browser provides the menu, keyboard navigation and form value. Single-line text fields scroll horizontally during editing.

```ts
Select(h, {
  id: "cadence",
  label: "Delivery",
  value: model.cadence,
  options: [
    { value: "daily", label: "Daily" },
    { value: "weekly", label: "Weekly" },
  ],
  onChange: (cadence) => Message.Schedule({ cadence }),
})
```

Here `cadence` is `"daily" | "weekly"`. The same options work with `RadioGroup`. Set `disabled` on individual options to make them unavailable.

## Show a compact choice

Use `presentation: "segmented"` for short, mutually exclusive options. The default `"list"` leaves more room for longer explanations. Use [Tabs](interactions.md) when a selection opens a panel.

```ts
RadioGroup(h, {
  id: "delivery",
  label: "Channel",
  presentation: "segmented",
  value: model.delivery,
  options: [
    { value: "email", label: "Email" },
    { value: "inbox", label: "Inbox" },
  ],
  onChange: (value) => Edit.Delivery({ value }),
})
```

Each segment is a native radio inside a label. The selected segment uses the theme accent. Tab enters the group, and arrow keys change the choice.

The row wraps as space shrinks. Labels can wrap too. The browser preserves the original option order, including in right-to-left layouts.

## Style controls across a project

The default `"pill"` gives actions rounded ends. Set `theme.controlShape` to `"rounded"` for buttons that follow the project radius.

Text fields, search, selects and multiline editors share inset backgrounds, corner radii and padding with the control system. Tabs and segmented tracks use the same fill. Focus, errors and high contrast keep their own cues.

Set `required: true` on the control. Its label keeps a rounded orange [asterisk](icons.md) with the last word, centered between the baseline and capital height. The icon is decorative. The native control exposes its required state.

A `TextArea` grows with its content where the browser supports `field-sizing`. Set `rows` for the starting height. Longer text stays editable in browsers with fixed-height controls.

Use `theme.typography` for shared sizes and weights. The example kit balances short Latin labels with their icons where the browser supports text trimming. Arabic uses normal line spacing, and search and select icons follow the reading direction.

Presses briefly scale the button content. The hit area stays put. System reduced motion or `theme.motion: "reduced"` disables the movement.
