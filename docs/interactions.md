# Navigation and feedback

[Example kit](../examples/ui/README.md) · [Register your own components](catalog.md)

Import the helpers from `@flick/example-ui` and load `@flick/example-ui/styles.css` once. The app owns selection, confirmation and pending work. Give repeated instances of `Tabs`, `ConfirmDialog` or `Breadcrumbs` under one parent distinct, stable `id` values. Effect uses these as child keys. A dialog’s `id` names the popup.

## Confirm a consequential action

Keep `ConfirmDialog` mounted. The trigger sends `onOpen`. Cancel and Escape send `onCancel`. Only the named confirmation sends `onConfirm`. Either answer should close the dialog in the app model.

```ts
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ConfirmDialog, Notice, Stack } from "@flick/example-ui"

const Message = UiSchema.TaggedEnum({ Open: {}, Cancel: {}, Discard: {} })

export const Draft = Html.component({
  name: "Draft",
  model: Schema.Struct({ confirming: Schema.Boolean, text: Schema.String }),
  message: Message,
}).make({
  init: () => ({ confirming: false, text: "New trailhead at the north gate." }),
  update: {
    Open: ($) => $.evolve({ confirming: true }),
    Cancel: ($) => $.evolve({ confirming: false }),
    Discard: ($) => $.evolve({ confirming: false, text: "" }),
  },
  view: (h, model) =>
    Stack(
      h,
      {},
      Notice(h, {
        title: model.text ? "Unsaved draft" : "Draft discarded",
        description: model.text,
      }),
      ConfirmDialog(h, {
        open: model.confirming,
        trigger: "Discard draft",
        title: "Discard this draft?",
        description: "You can’t recover the text.",
        intent: "danger",
        confirmLabel: "Discard",
        disabled: !model.text,
        onOpen: Message.Open(),
        onCancel: Message.Cancel(),
        onConfirm: Message.Discard(),
      }),
    ),
})
```

- Use `intent: "danger"` for destructive actions. The default is `"primary"`. Name the action in `confirmLabel`. Use `cancelLabel` to localize “Cancel”. Keep the two answers distinct.
- Effect’s `AlertDialog` opens in the browser’s top layer. Cancel takes focus, Tab stays in the popup and an outside press leaves it open. Closing returns focus to the trigger. A disabled trigger can receive returning focus and stays out of the normal Tab order. If the action removes the trigger, direct focus to the next useful control in the app.
- `disabled` blocks opening and confirming. For an asynchronous action, close the dialog, set `loading` and start the command from the update. A busy trigger stays focusable and blocks reopening. Ignore repeated requests in the update while pending. On failure, clear `loading` and show a recovery step.

## Switch panels

Supply a nonblank list `label`, unique string values and one `content` view per item. Store the selected value in the model. It must identify an item. The active panel mounts with a label from its tab.

```ts
Tabs(h, {
  label: "Entry",
  value: model.tab,
  items: [
    { value: "notes", label: "Notes", content: Text(h, { text: model.notes }) },
    { value: "history", label: "History", content: Text(h, { text: model.history }) },
  ],
  onChange: (value) => Message.SelectTab({ value }),
})
```

Left and Right move focus with the writing direction. Home and End jump to the edges. Enter, Space or a click selects a panel. A `disabled` item can receive arrow focus but cannot activate. Keep state that should survive panel switches in the parent.

## Mark a path

The last item is the current page. An item with `href` uses the same destination checks as `Link`. Tab visits each link, Left and Right move between links, and Enter follows the focused destination. Set `label` to localize the navigation landmark.

```ts
Breadcrumbs(h, {
  label: "Journal path",
  items: [{ label: "Journal", href: "/journal" }, { label: "North gate" }],
})
```

## Announce a result

`Notice` requires a `title`. Add an optional `description` for the next step. `neutral` is the default tone. It uses a polite status region, as do `accent`, `positive` and `warning`. Reserve `danger` for an urgent alert. State the result in words so it remains clear without color. For progress updates, keep a status region mounted and change its text.

```ts
Notice(h, {
  tone: "danger",
  title: "Save failed",
  description: "Reconnect and save again.",
})
```
