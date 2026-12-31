import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Button as KitButton, type ButtonElement } from "effect/ui/kit/Button"
import { nonblank } from "./required.js"

export type Action<M> =
  | { readonly onPress: M; readonly type?: "button"; readonly pressed?: boolean }
  | { readonly type: "submit" | "reset"; readonly onPress?: never; readonly pressed?: never }

export type ButtonProps<M, R = never> = Action<M> & {
  readonly id?: string
  readonly label: string
  readonly icon?: View.Content<M, R>
  readonly intent?: "primary" | "secondary" | "danger" | "quiet"
  readonly size?: "sm" | "md"
  readonly disabled?: boolean
  readonly loading?: boolean
}

export type IconButtonProps<M, R = never> = ButtonProps<M, R> & {
  readonly icon: View.Content<M, R>
}

function action<M, R>(
  h: Html.H<M>,
  props: ButtonProps<M, R>,
  iconOnly: boolean,
): ButtonElement<M, R> {
  const label = nonblank(props.label, iconOnly ? "IconButton.label" : "Button.label")
  const busy = props.loading === true
  return KitButton(h, {
    props: {
      type: props.type ?? "button",
      disabled: props.disabled || busy,
      focusableWhenDisabled: busy && !props.disabled,
    },
    onPress: props.onPress,
  })
    .class(
      "fl-button",
      `fl-button--${props.intent ?? "primary"}`,
      `fl-button--${props.size ?? "md"}`,
      iconOnly && "fl-icon-button",
    )
    .attrs({
      id: props.id,
      "aria-label": iconOnly ? label : undefined,
      "aria-pressed": props.pressed === undefined ? undefined : props.pressed ? "true" : "false",
      "aria-busy": busy ? "true" : undefined,
    })
    .children(
      props.icon !== undefined &&
        h.span.class("fl-button-icon").attr("aria-hidden", "true").children(props.icon),
      !iconOnly && label,
    )
}

/** A press sends a message. Only an explicit submit can submit a form. */
export function Button<M, R = never>(h: Html.H<M>, props: ButtonProps<NoInfer<M>, R>) {
  return action(h, props, false)
}

/** The icon is decorative. Give the action a short, stable accessible name. */
export function IconButton<M, R = never>(h: Html.H<M>, props: IconButtonProps<NoInfer<M>, R>) {
  return action(h, props, true)
}

/** Related actions wrap in source order and keep their native tab stops. */
export function ButtonGroup<M, const C extends readonly View.Input<NoInfer<M>, unknown>[]>(
  h: Html.H<M>,
  props: { readonly label: string },
  ...children: C
) {
  return h.div
    .class("fl-button-group")
    .attrs({ role: "group", "aria-label": nonblank(props.label, "ButtonGroup.label") })
    .children(...children)
}
