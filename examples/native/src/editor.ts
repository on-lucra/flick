import * as Native from "@effect/ui-native/Native"
import * as Appearance from "@effect/ui-native/kit/Appearance"
import { defaultTheme } from "@flick/ui/theme"
import * as Schema from "effect/Schema"
import * as UiSchema from "effect/ui/UiSchema"
import { NativeButton, NativeScreen, NativeStack, NativeText, NativeTextField } from "./views.js"

const Scheme = Schema.Literals(["light", "dark"])
const Message = UiSchema.TaggedEnum({
  ChangedScheme: { scheme: Scheme },
  ChangedFocus: { focused: Schema.Boolean },
  EditedName: { value: Schema.String },
  SavedName: { value: Schema.String },
  ResetDraft: {},
})

function pendingName(value: string, saved: string) {
  const name = value.trim()
  return name && name !== saved ? name : undefined
}

export const Editor = Native.component({
  name: "TripEditor",
  message: Message,
  model: Schema.Struct({
    scheme: Scheme,
    draft: Schema.String,
    saved: Schema.String,
    focused: Schema.Boolean,
    confirmed: Schema.Boolean,
  }),
}).make({
  init: () => ({ scheme: "light", draft: "", saved: "", focused: false, confirmed: false }),
  subscriptions: () => [Appearance.onChange((scheme) => Message.ChangedScheme({ scheme }))],
  update: {
    ChangedScheme: ($, { scheme }) => $.evolve({ scheme }),
    ChangedFocus: ($, { focused }) => $.evolve({ focused }),
    EditedName: ($, { value }) => $.evolve({ draft: value, confirmed: false }),
    SavedName: ($, { value }) => {
      const name = pendingName(value, $.model.saved)
      return name ? $.evolve({ saved: name, draft: name, confirmed: true }) : $.model
    },
    ResetDraft: ($) => $.evolve({ draft: $.model.saved, confirmed: false }),
  },
  view: (h, model) => {
    const colors = defaultTheme[model.scheme]
    return NativeScreen(
      h,
      colors,
      NativeStack(
        h,
        "md",
        NativeText(h, { colors, role: "heading", text: "Trip details" }),
        NativeTextField(h, {
          colors,
          label: "Trip name",
          value: model.draft,
          focused: model.focused,
          onFocusChange: (focused) => Message.ChangedFocus({ focused }),
          onInput: (value) => Message.EditedName({ value }),
          onSubmit: (value) => Message.SavedName({ value }),
        }),
        NativeButton(h, {
          colors,
          label: "Save",
          disabled: !pendingName(model.draft, model.saved),
          onPress: Message.SavedName({ value: model.draft }),
        }),
        NativeButton(h, {
          colors,
          label: "Reset",
          intent: "secondary",
          disabled: model.saved === model.draft,
          onPress: Message.ResetDraft(),
        }),
        model.confirmed && NativeText(h, { colors, role: "status", text: "Name saved" }),
      ),
    )
  },
})
