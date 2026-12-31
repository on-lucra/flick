import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { AlertDialog } from "effect/ui/kit/AlertDialog"
import { Button as KitButton } from "effect/ui/kit/Button"
import { NavigationLinks } from "effect/ui/kit/NavigationLinks"
import { Tabs as KitTabs } from "effect/ui/kit/Tabs"
import { Button } from "./button.js"
import { linkHref } from "./layout.js"
import { nonblank } from "./required.js"
import type { Tone } from "@flick/core/theme"

type TabItem<C> = {
  readonly value: string
  readonly label: string
  readonly content: C
  readonly disabled?: boolean
}

/** Arrow keys move focus. Click, Enter or Space requests a new panel. */
export function Tabs<M, const Items extends readonly TabItem<View.Content<NoInfer<M>, unknown>>[]>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly label: string
    readonly value: string
    readonly items: Items
    readonly onChange: (value: string) => NoInfer<M>
  },
) {
  // Carry each panel's service requirements through Array.map.
  const items: readonly TabItem<Items[number]["content"]>[] = props.items
  if (!items.some((item) => item.value === props.value)) {
    throw new Error("Tabs.value must match an item.")
  }
  return KitTabs(h, {
    key: props.id,
    props: {
      value: props.value,
      tabs: items.map(({ value, disabled }) => ({ value, disabled })),
    },
    onEmit: { Selected: ({ value }) => props.onChange(value) },
    view: (tabs) =>
      tabs.root(h.div.class("fl-tabs").attr("id", props.id)).children(
        tabs
          .list(h.div.class("fl-tab-list").attr("aria-label", nonblank(props.label, "Tabs.label")))
          .children(
            items.map(({ value, label }) =>
              tabs
                .tab({ element: h.button.class("fl-tab"), value })
                .children(nonblank(label, "Tab label")),
            ),
          ),
        items.map(({ value, content }) =>
          tabs.panel({ element: h.div.class("fl-tab-panel"), value })?.children(content),
        ),
      ),
  })
}

/** Keep this mounted and set open to false in the caller's cancel and confirm handlers. */
export function ConfirmDialog<M>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly open: boolean
    readonly trigger: string
    readonly title: string
    readonly description?: string
    readonly confirmLabel: string
    readonly cancelLabel?: string
    readonly intent?: "primary" | "danger"
    readonly disabled?: boolean
    readonly loading?: boolean
    readonly onOpen: NoInfer<M>
    readonly onCancel: NoInfer<M>
    readonly onConfirm: NoInfer<M>
  },
) {
  const intent = props.intent ?? "primary"
  const busy = props.loading === true
  const blocked = busy || props.disabled === true
  const cancel = nonblank(props.cancelLabel ?? "Cancel", "ConfirmDialog.cancelLabel")
  const confirm = nonblank(props.confirmLabel, "ConfirmDialog.confirmLabel")
  if (confirm.trim().toLowerCase() === cancel.trim().toLowerCase()) {
    throw new Error("ConfirmDialog needs distinct confirm and cancel labels.")
  }
  const title = nonblank(props.title, "ConfirmDialog.title")
  const trigger = nonblank(props.trigger, "ConfirmDialog.trigger")
  return AlertDialog(h, {
    key: props.id,
    props: { open: props.open, id: props.id },
    onEmit: {
      RequestedOpen: () => (blocked || props.open ? undefined : props.onOpen),
      RequestedClose: () => (props.open ? props.onCancel : undefined),
      Settled: () => undefined,
    },
    view: (dialog) =>
      h.div.class("fl-confirm").children(
        dialog
          .finalFocus(
            // A completed action may disable its own trigger. Keep it available
            // for focus restoration, but take it out of the normal Tab order.
            KitButton(h, {
              element: dialog.trigger(h.button.disabled(blocked)),
              props: { disabled: blocked, focusableWhenDisabled: true },
            })
              .class(`fl-button fl-button--${intent} fl-button--md`)
              .attrs({
                tabindex: props.disabled ? "-1" : undefined,
                "aria-busy": busy ? "true" : undefined,
              }),
          )
          .children(h.span.class("fl-button-label").children(trigger)),
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div.class("fl-dialog-backdrop")),
          dialog.viewport(h.div.class("fl-dialog-viewport")).children(
            dialog.popup(h.div.class("fl-dialog")).children(
              dialog.title(h.h2.class("fl-dialog-title")).children(title),
              props.description?.trim() &&
                dialog.description(h.p.class("fl-dialog-description")).children(props.description),
              h.div.class("fl-dialog-actions").children(
                dialog
                  .initialFocus(
                    dialog.close(h.button.class("fl-button fl-button--secondary fl-button--md")),
                  )
                  .children(h.span.class("fl-button-label").children(cancel)),
                Button(h, {
                  label: confirm,
                  intent,
                  onPress: props.onConfirm,
                  loading: busy,
                  disabled: !props.open || props.disabled === true,
                }),
              ),
            ),
          ),
        ),
      ),
  })
}

/** Danger announces an alert. Other notices use a polite status region. */
export function Notice<M>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly title: string
    readonly description?: string
    readonly tone?: Tone
  },
) {
  const tone = props.tone ?? "neutral"
  return h.div
    .class(`fl-notice fl-notice--${tone}`)
    .attrs({ id: props.id, role: tone === "danger" ? "alert" : "status", "aria-atomic": "true" })
    .children(
      h.strong.children(nonblank(props.title, "Notice.title")),
      props.description?.trim() && h.p.children(props.description),
    )
}

/** The last crumb represents the current page, with or without an href. */
export function Breadcrumbs<M>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly label?: string
    readonly items: readonly { readonly label: string; readonly href?: string }[]
  },
) {
  if (!props.items.length) throw new Error("Breadcrumbs needs at least one item.")
  const label = nonblank(props.label ?? "Breadcrumb", "Breadcrumbs.label")
  return NavigationLinks(h, {
    key: props.id,
    view: (links) =>
      links
        .root(h.nav.class("fl-breadcrumbs").attrs({ id: props.id, "aria-label": label }))
        .children(
          links.list(h.ul.attr("role", "list")).children(
            props.items.map((item, index) => {
              const active = index === props.items.length - 1
              const text = nonblank(item.label, "Breadcrumb label")
              return links
                .item(h.li)
                .children(
                  item.href === undefined
                    ? h.span.attr("aria-current", active ? "page" : undefined).children(text)
                    : links
                        .link({ element: h.a.attr("href", linkHref(item.href)), active })
                        .children(text),
                )
            }),
          ),
        ),
  })
}
