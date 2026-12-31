import type { Html } from "effect/ui/html"
import { Button as KitButton } from "effect/ui/kit/Button"

export type Action<M> =
  | { readonly onPress: M; readonly type?: "button" }
  | { readonly type: "submit" | "reset"; readonly onPress?: never }

export type ButtonProps<M> = Action<M> & {
  readonly label: string
  readonly intent?: "primary" | "secondary" | "danger" | "quiet"
  readonly size?: "sm" | "md"
  readonly disabled?: boolean
  readonly loading?: boolean
}

/** A press sends a message. Only an explicit submit can submit a form. */
export function Button<M>(h: Html.H<M>, props: ButtonProps<NoInfer<M>>) {
  const busy = props.loading === true
  return KitButton(h, {
    props: {
      type: props.type ?? "button",
      disabled: props.disabled || busy,
      focusableWhenDisabled: busy && !props.disabled,
    },
    onPress: props.onPress,
  })
    .class(`fl-button fl-button--${props.intent ?? "primary"} fl-button--${props.size ?? "md"}`)
    .attr("aria-busy", busy ? "true" : undefined)
    .children(props.label)
}
