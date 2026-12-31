# Surfaces and data views

Pass the view's `h` first. Render actions with the same message type. A slot accepts Effect `View.Content`, including builders and child components with service requirements. Use `Stack` or `Inline` for several items in one slot.

## Show one result

Keep the request in the app. Build only the branch the model selects.

```ts
import type { Html } from "effect/ui/html"
import { Badge, Button, DataTable, DataView } from "@flick/ui"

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

`DataView` uses a visible status label and three decorative lines while loading. The ready branch returns the supplied view directly. For empty and failed results, pass a `title`, optional `description` and optional `action`. The same props work on `EmptyState` and `ErrorState` alone. Each uses an `h2` with a polite status or urgent alert. Actions stay outside the live message.

Try the interactive [balance checks](../examples/ledger/src/catalog-balances.ts) in the Ledger preview gallery under `Patterns/balances`. Switch the source to see loading and recovery.

## Choose a table layout

Give `DataTable` a meaningful `caption`, `rows` and at least one column. The caption names the focusable scroll area and remains available to assistive technology. Use a visible heading nearby for context. An optional `id` identifies the scroll area.

- Give each column a unique `key`, a short `heading` and a pure `render(row)` returning a string or view. Set `align: "end"` for amounts. The default is `"start"`.
- Supply a stable, unique string from `rowKey(row)` when sorting, filtering or including controls. Put a named button or link in a cell. Keep rows passive.
- The default `narrow: "scroll"` keeps values aligned across rows. Overflow stays inside the keyboard-accessible region.
- Choose `narrow: "stack"` for individual records. Below 36rem of available inline space the browser pairs each value with its column heading. Controls stay mounted. Browsers without container queries keep the scroll layout.

## Compose a page

| View            | Props and children                                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`    | `title` becomes the page's `h1`. Optional `actions` wrap below it when space runs out.                                                                                        |
| `SettingsGroup` | `title` names a fieldset. Pass the individual labeled fields as children after the props.                                                                                     |
| `Card`          | Optional `id`, `padding` and `gap`. Both spaces default to `"md"`. Pass children after the props.                                                                             |
| `Badge`         | Use `text` to name a status. Optional `tone` reinforces it with color.                                                                                                        |
| `Avatar`        | Supply a person's `name`. Optional `src` replaces initials once loaded. Choose `size` from `"sm"`, `"md"` (default) and `"lg"`. Set `decorative: true` beside a visible name. |
| `Metric`        | Supply a `label` and a formatted `value` string. Optional `detail` adds context. Optional `tone` colors the value.                                                            |
| `Progress`      | Supply a `label` and numeric `value`. The native bar clamps to zero through `max` (default 100). Nonfinite values or a nonpositive maximum leave progress indeterminate.      |
| `Skeleton`      | Optional `lines` from 1 to 4, default 1. These static marks are hidden from assistive technology. Include a visible status nearby.                                            |

Space steps run from `none` through `xs`, `sm`, `md`, `lg`, `xl` and `2xl`. Tones are `neutral` (default), `accent`, `positive`, `warning` and `danger`. See [theming](theming.md) for the shared palette and density settings.
