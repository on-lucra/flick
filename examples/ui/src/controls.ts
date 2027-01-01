import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Input } from "effect/ui/kit/Input"
import { fieldLabel } from "./field-label.js"
import { Icon } from "./icon.js"
import { check, chevronDown, search } from "./icons.js"
import { nonblank } from "./required.js"

interface FieldProps {
  readonly id: string
  readonly label: string
  readonly name?: string
  readonly hint?: string
  readonly error?: string
  readonly disabled?: boolean
  readonly required?: boolean
}

interface LabeledField extends FieldProps {
  /** Keep the native label accessible when nearby content already identifies the field. */
  readonly hideLabel?: boolean
}

interface TextEntryProps<M> extends LabeledField {
  readonly value: string
  readonly onInput: (value: string) => M
  /** Validate after the edit. Clear a stale error in the field's input update. */
  readonly onBlur?: () => M
  /** Describes the field to Flick. The form owns validation. */
  readonly validation?: "email" | "tel" | "custom" | "optional"
  readonly minLength?: number
  readonly maxLength?: number
  readonly placeholder?: string
  readonly autoComplete?: string
}

export interface SearchFieldProps<M> extends TextEntryProps<M> {
  /** Attach focus commands to the native input inside the field. */
  readonly ref?: ReturnType<typeof Html.ref<"input">>
}

export interface TextFieldProps<M> extends SearchFieldProps<M> {
  readonly type?: "text" | "email" | "password" | "tel" | "url" | "date"
  readonly pattern?: string
}

export interface TextAreaProps<M> extends TextEntryProps<M> {
  readonly rows?: number
}

export interface CheckboxProps<M> extends FieldProps {
  readonly checked: boolean
  readonly onChange: (checked: boolean) => M
}

export type SwitchProps<M> = CheckboxProps<M>

export interface ChoiceOption<V extends string = string> {
  readonly value: V
  readonly label: string
  readonly disabled?: boolean
}

interface ChoiceProps<M, V extends string> extends FieldProps {
  readonly value: NoInfer<V>
  readonly options: readonly ChoiceOption<V>[]
  readonly onChange: (value: NoInfer<V>) => M
}

export interface RadioGroupProps<M, V extends string = string> extends ChoiceProps<M, V> {
  /** Segments wrap in source order and retain one native radio group. */
  readonly presentation?: "list" | "segmented"
  readonly hideLabel?: boolean
}

export interface SelectProps<M, V extends string = string> extends ChoiceProps<M, V> {
  readonly hideLabel?: boolean
}

function attributes(props: FieldProps) {
  const id = nonblank(props.id, "Field id")
  if (/\s/u.test(id)) throw new Error("Use a field id without spaces.")
  const ids = [props.hint && `${props.id}-hint`, props.error && `${props.id}-error`]
  return {
    id,
    name: props.name,
    required: props.required ? "" : undefined,
    "aria-invalid": props.error ? "true" : undefined,
    "aria-describedby": ids.filter(Boolean).join(" ") || undefined,
  } satisfies Html.Attributes
}

function label<M>(h: Html.H<M>, props: FieldProps) {
  return fieldLabel(h, nonblank(props.label, "Field label"), props.required)
}

function details<M>(h: Html.H<M>, props: FieldProps) {
  return [
    props.hint && h.span.class("fl-hint").id(`${props.id}-hint`).children(props.hint),
    props.error &&
      h.span.class("fl-error").id(`${props.id}-error`).attr("role", "alert").children(props.error),
  ]
}

function field<M>(h: Html.H<M>, props: LabeledField, control: View.Content<M>) {
  return h.div.class("fl-field").children(
    h.label
      .class("fl-label", props.hideLabel && "fl-label--hidden")
      .attr("for", props.id)
      .children(label(h, props)),
    control,
    details(h, props),
  )
}

function textAttributes<M>(props: TextEntryProps<M>) {
  return {
    ...attributes(props),
    placeholder: props.placeholder,
    autocomplete: props.autoComplete,
    minlength: props.minLength?.toString(),
    maxlength: props.maxLength?.toString(),
    "data-flick-validation": props.validation,
  } satisfies Html.Attributes
}

function textInput<M>(h: Html.H<M>, props: TextFieldProps<M>, type: string) {
  const input = Input(h, {
    element: props.ref && h.input.ref(props.ref),
    props: { value: props.value, disabled: props.disabled },
    onUpdate: ({ value }) => props.onInput(value),
  })
    .class("fl-input")
    .attrs({ ...textAttributes(props), type, pattern: props.pattern })
  const { onBlur } = props
  return !props.disabled && onBlur
    ? input.on("blur", ({ disabled }) => (disabled ? undefined : onBlur()))
    : input
}

export function TextField<M>(h: Html.H<M>, props: TextFieldProps<NoInfer<M>>) {
  return field(h, props, textInput(h, props, props.type ?? "text"))
}

export function SearchField<M>(h: Html.H<M>, props: SearchFieldProps<NoInfer<M>>) {
  return field(
    h,
    props,
    h.span
      .class("fl-search")
      .children(
        Icon(h, { glyph: search, decorative: true, tone: "muted" }),
        textInput(h, props, "search"),
      ),
  )
}

export function TextArea<M>(h: Html.H<M>, props: TextAreaProps<NoInfer<M>>) {
  const input = h.textarea
    .class("fl-input")
    .attrs({ ...textAttributes(props), rows: String(props.rows ?? 4) })
    .value(props.value)
    .disabled(!!props.disabled)

  if (props.disabled) return field(h, props, input)
  const control = input.on("input", ({ value }) => props.onInput(value))
  const { onBlur } = props
  return field(
    h,
    props,
    onBlur ? control.on("blur", ({ disabled }) => (disabled ? undefined : onBlur())) : control,
  )
}

/** Option values determine the accepted value and the callback's argument type. */
export function Select<M, const V extends string>(h: Html.H<M>, props: SelectProps<NoInfer<M>, V>) {
  const select = h.select
    .class("fl-input")
    .attrs(attributes(props))
    .value(props.value)
    .disabled(!!props.disabled)
    .children(
      props.options.map(({ value, label, disabled }) =>
        h.option.key(value).attr("value", value).disabled(!!disabled).children(label),
      ),
    )

  const control = props.disabled
    ? select
    : select.on("change", ({ value }) => {
        const option = props.options.find((item) => item.value === value)
        return option && !option.disabled ? props.onChange(option.value) : undefined
      })
  // A closed native select clips long labels. Wrap the same text visually while
  // keeping the browser in charge of the menu, value, focus and accessible name.
  const selected = props.options.find((item) => item.value === props.value)
  return field(
    h,
    props,
    h.span
      .class("fl-select")
      .children(
        control,
        selected &&
          h.span
            .class("fl-select-value")
            .attr("aria-hidden", "true")
            .children(h.span.children(selected.label)),
        Icon(h, { glyph: chevronDown, size: "sm", decorative: true, tone: "muted" }),
      ),
  )
}

function toggle<M>(h: Html.H<M>, props: CheckboxProps<M>, asSwitch: boolean) {
  const input = h.input
    .class(asSwitch ? "fl-switch" : "fl-checkbox")
    .attrs({ ...attributes(props), type: "checkbox", role: asSwitch ? "switch" : undefined })
    .checked(props.checked)
    .disabled(!!props.disabled)

  return h.div.class("fl-field").children(
    h.label
      .class("fl-choice")
      .attr("for", props.id)
      .children(
        props.disabled ? input : input.on("change", ({ checked }) => props.onChange(checked)),
        !asSwitch && Icon(h, { glyph: check, size: "sm", decorative: true }),
        h.span.class("fl-label").children(label(h, props)),
      ),
    details(h, props),
  )
}

export function Checkbox<M>(h: Html.H<M>, props: CheckboxProps<NoInfer<M>>) {
  return toggle(h, props, false)
}

export function Switch<M>(h: Html.H<M>, props: SwitchProps<NoInfer<M>>) {
  return toggle(h, props, true)
}

/** One native radio name enables arrow navigation and form validation across the set. */
export function RadioGroup<M, const V extends string>(
  h: Html.H<M>,
  props: RadioGroupProps<NoInfer<M>, V>,
) {
  const segmented = props.presentation === "segmented"
  const common = attributes(props)
  const name = nonblank(props.name ?? props.id, "RadioGroup.name")
  return h.fieldset
    .class("fl-field fl-radio-group")
    .id(props.id)
    .disabled(!!props.disabled)
    .children(
      h.legend.class("fl-label", props.hideLabel && "fl-label--hidden").children(label(h, props)),
      h.div.class(segmented && "fl-segments").children(
        props.options.map((option, index) => {
          const id = `${props.id}-${index}`
          const disabled = !!(props.disabled || option.disabled)
          const input = h.input
            .class("fl-radio")
            .attrs({
              ...common,
              type: "radio",
              name,
              id,
              value: option.value,
            })
            .checked(option.value === props.value)
            .disabled(disabled)
          return h.label
            .key(option.value)
            .class(segmented ? "fl-segment" : "fl-choice")
            .attr("for", id)
            .children(
              disabled
                ? input
                : input.on("change", ({ checked }) =>
                    checked ? props.onChange(option.value) : undefined,
                  ),
              h.span.children(option.label),
            )
        }),
      ),
      details(h, props),
    )
}
