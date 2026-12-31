import "@flick/example-ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import "./optics.css"
import type { PreviewNavigation } from "@flick/dev"
import { flower, spark } from "@flick/example-ui/icons"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Case } from "effect/ui/testing"
import { Button, Container, Heading, Icon, Inline, Screen, Stack, Text } from "@flick/example-ui"
import {
  arrowRight,
  arrowUpRight,
  bookmark,
  calendar,
  check,
  heart,
  pen,
  plus,
  smile,
  star,
  sun,
} from "@flick/example-ui/icons"
import { Hello, Message } from "./app.js"

const Guide = UiSchema.TaggedEnum({ Toggle: {} })
const Alignment = Html.component({
  name: "Hello",
  model: Schema.Struct({ shown: Schema.Boolean }),
  message: Guide,
}).make({
  init: () => ({ shown: true }),
  update: { Toggle: ($) => $.evolve({ shown: !$.model.shown }) },
  view: (h, { shown }) =>
    Screen(
      h,
      { placement: "center", padding: "lg", id: "optics" },
      Container(
        h,
        { size: "md", gap: "xl", align: "center" },
        Heading(h, { text: "Optical alignment", level: 1 }),
        h.div
          .class("optical-samples", shown && "axis")
          .children(
            [
              plus,
              check,
              arrowRight,
              arrowUpRight,
              heart,
              star,
              sun,
              smile,
              calendar,
              bookmark,
            ].map((glyph) =>
              h.span.class("sample").children(Icon(h, { glyph, decorative: true, size: "xl" })),
            ),
          ),
        Stack(
          h,
          { gap: "md", align: "center" },
          h.div
            .class("optical-row", shown && "axis")
            .children(
              Inline(
                h,
                { gap: "sm", align: "center" },
                Icon(h, { glyph: pen, tone: "violet", decorative: true }),
                Text(h, { role: "label", text: "Personalize" }),
              ),
            ),
          Button(h, {
            label: shown ? "Hide guides" : "Show guides",
            icon: Icon(h, { glyph: plus, decorative: true }),
            onPress: Guide.Toggle(),
          }),
        ),
      ),
    ),
})

export const previews = {
  ...Case.make(Hello, {
    default: {},
    personal: { messages: [Message.Rename({ name: "Maya" }), Message.Choose({ wish: "magic" })] },
    french: { messages: [Message.Switch({ tag: "fr-FR" }), Message.Choose({ wish: "love" })] },
    arabic: { messages: [Message.Switch({ tag: "ar-KW" }), Message.Choose({ wish: "joy" })] },
    edit: { messages: [Message.Edit()] },
  }),
  ...Case.make(Alignment, { optics: {} }),
}
export const ready = {
  default: "#wish",
  personal: "#wish",
  french: "#wish",
  arabic: "#wish",
  edit: "#recipient",
  optics: "#optics",
}

export const navigation = {
  default: { label: "Sunshine", glyph: sun, tone: "yellow" },
  personal: { label: "For Maya", glyph: heart, tone: "pink" },
  french: { glyph: flower, tone: "blue" },
  arabic: { glyph: smile, tone: "green" },
  edit: { label: "Personalize", glyph: pen, tone: "orange" },
  optics: { label: "Optical guides", glyph: spark, tone: "violet" },
} satisfies PreviewNavigation<typeof previews>
