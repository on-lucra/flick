import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Button, Screen, Stack, TextField } from "@flick/ui"

const Message = UiSchema.TaggedEnum({
  Edit: { value: Schema.String },
  Save: {},
})

export const Ledger = Html.component({
  name: "Ledger",
  model: Schema.Struct({ memo: Schema.String, saved: Schema.String }),
  message: Message,
}).make({
  init: () => ({ memo: "", saved: "" }),
  update: {
    Edit: ($, { value }) => ({ ...$.model, memo: value }),
    Save: ($) => ({ ...$.model, saved: $.model.memo.trim() }),
  },
  view: (h, model) =>
    Screen(
      h,
      {},
      h.section.class("transfer").children(
        Stack(
          h,
          { gap: "xl" },
          h.header.children(h.span.class("brand").children("Ledger"), h.h1("Transfer details")),
          h.div.class("amount").children(h.span("Atlas Print Co."), h.strong("$1,280.00")),
          TextField(h, {
            id: "memo",
            label: "Memo",
            value: model.memo,
            placeholder: "Add a note",
            onInput: (value) => Message.Edit({ value }),
          }),
          Button(h, {
            label: "Save memo",
            onPress: Message.Save(),
            disabled: !model.memo.trim() || model.memo.trim() === model.saved,
          }),
          h.div
            .attr("role", "status")
            .children(model.saved && model.memo.trim() === model.saved ? "Memo saved" : ""),
        ),
      ),
    ),
})
