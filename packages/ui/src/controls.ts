import type { Html } from "effect/ui/html"
import { Input } from "effect/ui/kit/Input"

export interface TextFieldProps<M> {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly onInput: (value: string) => M
  readonly placeholder?: string
  readonly hint?: string
  readonly error?: string
  readonly disabled?: boolean
  readonly required?: boolean
}

export function TextField<M>(h: Html.H<M>, props: TextFieldProps<NoInfer<M>>) {
  const description = props.error || props.hint
  const descriptionId = props.id + "-details"
  return h.div.class("fl-field").children(
    h.label.class("fl-label").attr("for", props.id).children(props.label),
    Input(h, {
      props: { value: props.value, disabled: props.disabled },
      onUpdate: ({ value }) => props.onInput(value),
    })
      .class("fl-input")
      .attrs({
        id: props.id,
        placeholder: props.placeholder,
        required: props.required ? "" : undefined,
        "aria-invalid": props.error ? "true" : undefined,
        "aria-describedby": description ? descriptionId : undefined,
      }),
    description &&
      h.span
        .class(props.error ? "fl-error" : "fl-hint")
        .attrs({ id: descriptionId, role: props.error ? "alert" : undefined })
        .children(description),
  )
}
