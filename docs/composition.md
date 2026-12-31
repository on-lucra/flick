# Names, facts and actions

[Example kit](../examples/ui/README.md) · [Register your own components](catalog.md)

Use `Identity` for a person or account, `Facts` for the details of one record and `ActionBar` for the next step. Each can stand alone. A [Card](patterns.md) supplies the surface and spacing when they belong together.

## Review a payment

```ts
import type { Html } from "effect/ui/html"
import { ActionBar, Avatar, Button, Card, Facts, Identity, Money } from "@flick/example-ui"

function Payment<M>(h: Html.H<M>, review: NoInfer<M>, cancel: NoInfer<M>) {
  const name = "Inès Laurent"
  return Card(
    h,
    {
      header: Identity(h, {
        leading: Avatar(h, { name, decorative: true }),
        title: name,
        detail: "Studio account",
      }),
      footer: ActionBar(h, {
        status: "Ready for review",
        secondary: Button(h, { label: "Cancel", intent: "secondary", onPress: cancel }),
        primary: Button(h, { label: "Review payment", onPress: review }),
      }),
    },
    Facts(h, {
      items: [
        { label: "Reference", value: "INV-1048" },
        { label: "Amount", value: Money(h, { minor: 12500, currency: "EUR", locale: "en" }) },
      ],
    }),
  )
}
```

## Keep the name visible

Give `Identity` a nonblank `title` and an optional `detail`. The name wraps in full. A portrait in `leading` can be decorative when the adjacent name already identifies the person. Use `trailing` for a short status or action.

## Let each fact fit

`Facts` renders a description list. Each item pairs a nonblank `label` with a string or view in `value`. Values align at the inline end and move below their own labels when space runs out.

Plain strings get their own text direction. Pass [Money](locale.md) for localized amounts or a `time` element for a date. Use [DataTable](patterns.md) to compare multiple records.

## Keep feedback separate

Give `ActionBar` a `primary` action. An optional `secondary` action comes first in reading and tab order. Pass actual controls so each keeps its label, intent and keyboard behavior.

Use a short string or text view in `status`. It updates a polite live region beside the controls. For feedback already visible in a button or another label, use `announcement` instead. It updates a visually hidden live region. Choose one per bar.

In the [editor](../examples/ledger/src/catalog-editor.ts), the save action changes to “Saved” on success. Edits restore “Save changes”. Undo and redo keep their own names.

When actions need more room, they wrap beneath the feedback. At 26rem of available width or less, buttons and confirmation triggers expand into the remaining space.

Each helper accepts an optional `id` on its root. Build all views with the same `h` to preserve the parent’s message type and the services its children require.
