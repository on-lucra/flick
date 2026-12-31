# Surfaces and data views

[Example kit](../examples/ui/README.md) · [Register your own components](catalog.md)

Pass the view's `h` first. Render actions with the same message type. Slots accept Effect `View.Content`, including builders and components with service requirements.

## Group one record

Pass body content as children of `Card`. Use the optional `header` and `footer` slots for context and actions. Group several items in a slot with `Stack` or `Inline`.

Run `flick inspect Card` in the project to find local replacements. If it names one, import that component.

```ts
import type { Html } from "effect/ui/html"
import { ActionBar, Button, Card, Heading, Metric, Money } from "@flick/example-ui"

function Invoice<M>(h: Html.H<M>, cents: bigint, paid: boolean, open: NoInfer<M>) {
  return Card(
    h,
    {
      as: "article",
      header: Heading(h, { level: 2, text: "June invoice" }),
      footer: ActionBar(h, {
        status: paid ? "Paid" : "Due June 30",
        primary: Button(h, { label: "View invoice", onPress: open }),
      }),
    },
    Metric(h, {
      label: "Total",
      value: Money(h, { minor: cents, currency: "USD", locale: "en-US" }),
    }),
  )
}
```

Use `as` to change the default `div` to an `article` or `section`. Set `id` to target the card. Supply your own headings and actions.

Padding defaults to `"lg"` and adapts to the available width. The default `gap` of `"md"` separates the header and body items.

A final `DataTable` in the body extends to the card edge. Use `padding: "none"` and `gap: "none"` for custom edge-to-edge content.

See [compositions](composition.md) for `Identity`, `Facts` and `ActionBar`, and [locale and money](locale.md) for formatting an exact amount.

## Show one result

Keep the request in the app. Build only the branch the model selects.

```ts
import type { Html } from "effect/ui/html"
import { Badge, Button, DataTable, DataView } from "@flick/example-ui"

type Job = {
  readonly id: string
  readonly name: string
  readonly finished: boolean
}

function Jobs<M>(h: Html.H<M>, result: "loading" | "failed" | readonly Job[], retry: NoInfer<M>) {
  if (result === "loading") {
    return DataView(h, { state: "loading", label: "Loading jobs" })
  }
  if (result === "failed") {
    return DataView(h, {
      state: "error",
      title: "Couldn’t load jobs",
      action: Button(h, { label: "Try again", onPress: retry }),
    })
  }
  if (result.length === 0) {
    return DataView(h, { state: "empty", title: "No jobs scheduled" })
  }
  return DataView(h, {
    state: "ready",
    content: DataTable(h, {
      caption: "Scheduled jobs",
      rows: result,
      rowKey: (job) => job.id,
      narrow: "stack",
      columns: [
        { key: "name", heading: "Job", render: (job) => job.name },
        {
          key: "state",
          heading: "Status",
          align: "end",
          render: (job) =>
            job.finished
              ? Badge(h, { text: "Done", tone: "positive" })
              : Badge(h, { text: "Queued" }),
        },
      ],
    }),
  })
}
```

`DataView` uses a visible status label and three decorative lines while loading. The ready branch returns the supplied view directly.

For empty and failed results, pass a `title`, optional `description` and optional `action`. These props also work on `EmptyState` and `ErrorState`.

Both states use an `h2`. Empty results announce a polite status and errors trigger an alert. Actions stay outside the live message.

Try the interactive [balance checks](../examples/ledger/src/catalog-balances.ts) in the Ledger preview gallery under `Patterns/balances`. Switch the source to see loading and recovery.

## Choose a table layout

Give `DataTable` a meaningful `caption`, `rows` and at least one column. Use a visible heading nearby for context.

The caption names the focusable scroll area for assistive technology. An optional `id` identifies the scroll area.

- Give each column a unique `key`, a short `heading` and a pure `render(row)` returning a string or view. Set `align: "end"` for amounts. The default is `"start"`.
- Supply a stable, unique string from `rowKey(row)` when sorting, filtering or including controls. Put a named button or link in a cell. Keep rows passive.
- The default `narrow: "scroll"` keeps values aligned across rows. Overflow stays inside the keyboard-accessible region.
- Choose `narrow: "stack"` for individual records. Below 36rem, a record becomes a compact grid. A leading choice and trailing amount can share the first line. Related details sit below. Under 17rem the grid falls back to a single column.
- Plain values and repeated roles keep their captions. An unambiguous identity, labeled action, status or end-aligned amount can omit the repeated caption. Table headings and controls stay mounted. Browsers without container queries keep the scroll layout.

## Compose a page

| View            | Props and children                                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`    | `title` becomes the page's `h1`. Optional `actions` wrap below it when space runs out.                                                                                        |
| `SettingsGroup` | `title` names a fieldset. Pass the individual labeled fields as children after the props.                                                                                     |
| `Badge`         | Use `text` to name a status. Neutral status is plain text. A semantic `tone` adds a small dot.                                                                                                        |
| `Avatar`        | Supply a person's `name`. Optional `src` replaces initials once loaded. Choose `size` from `"sm"`, `"md"` (default) and `"lg"`. Set `decorative: true` beside a visible name. |
| `Metric`        | Supply a `label` and a `value` string or view such as `Money`. Optional `detail` adds context. Optional `tone` colors the value.                                              |
| `Progress`      | Supply a `label` and numeric `value`. The native bar clamps to zero through `max` (default 100). Nonfinite values or a nonpositive maximum leave progress indeterminate.      |
| `Skeleton`      | Optional `lines` from 1 to 4, default 1. These static marks are hidden from assistive technology. Include a visible status nearby.                                            |

Space steps run from `none` through `xs`, `sm`, `md`, `lg`, `xl` and `2xl`. Tones are `neutral` (default), `accent`, `positive`, `warning` and `danger`. See [theming](theming.md) for the shared palette and density settings.
