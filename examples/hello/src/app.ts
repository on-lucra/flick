import { Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { Form } from "effect/ui/kit/Form"
import {
  Button,
  ButtonGroup,
  Icon,
  IconButton,
  Inline,
  Screen,
  Select,
  TextField,
  type IconGlyph,
  type Swatch,
} from "@flick/example-ui"
import {
  bolt,
  check,
  close,
  flower,
  heart,
  leaf,
  pen,
  smile,
  star,
  sun,
} from "@flick/example-ui/icons"
import { createLocale, messages } from "@flick/core/locale"
import { locale } from "../flick.locale.js"
import en from "./locales/en.json"
import fr from "./locales/fr.json"
import ar from "./locales/ar.json"

const wishes = ["sunshine", "love", "magic", "luck", "energy", "joy"] as const
type Wish = (typeof wishes)[number]
const emblems = {
  sunshine: [sun, "yellow"],
  love: [heart, "pink"],
  magic: [star, "violet"],
  luck: [leaf, "green"],
  energy: [bolt, "orange"],
  joy: [smile, "blue"],
} as const satisfies Record<Wish, [IconGlyph, Swatch]>

const languages = [
  { value: "en-US", label: "English" },
  { value: "fr-FR", label: "Français" },
  { value: "ar-KW", label: "العربية" },
]
const Model = Schema.Struct({
  tag: Schema.String,
  wish: Schema.Literals(wishes),
  name: Schema.String,
  editing: Schema.Boolean,
})
export const Message = UiSchema.TaggedEnum({
  Switch: { tag: Schema.String },
  Choose: { wish: Schema.Literals(wishes) },
  Edit: {},
  Rename: { name: Schema.String },
  Done: {},
  Clear: {},
})
type H = Html.H<typeof Message.Type>
type Model = typeof Model.Type
const field = Html.ref("Recipient", "input")
const edit = Html.ref("Personalize", "button")
const focusName = HtmlCommand.focus(field, () => Component.noop)
const focusEdit = HtmlCommand.focus(edit, () => Component.noop)
const dictionary = (lang: string) => messages(en, { fr, ar }, lang)
type Translate = ReturnType<typeof dictionary>["t"]

function Lettering(h: H, model: Model, t: Translate) {
  const [symbol, color] = emblems[model.wish]
  const person = model.name.trim() || t("you")
  const caption = [t("start"), person, t("first"), t("second"), t(model.wish)].join(" ")
  const icon = (glyph: IconGlyph, tone: Swatch) =>
    Icon(h, { glyph, tone, decorative: true, size: "inline" })
  return h.h1
    .class("greeting", person.length > 8 && "greeting--name")
    .attrs({
      "aria-label": caption,
      "aria-live": model.editing ? "off" : "polite",
      "aria-atomic": "true",
      id: "wish",
    })
    .children(
      h.span
        .class("line")
        .children(
          h.span.class("hello-opening").children(t("start")),
          icon(model.wish === "love" ? smile : heart, model.wish === "love" ? "orange" : "pink"),
          h.bdi.class("hello-person").children(person),
        ),
      h.span
        .class("line")
        .children(
          h.span.class("hello-middle").children(t("first")),
          icon(flower, "violet"),
          h.span.class("hello-bridge").children(t("second")),
        ),
      h.span
        .class("line")
        .children(icon(symbol, color), h.span.class("hello-ending").children(t(model.wish))),
    )
}

function Picker(h: H, model: Model, t: Translate) {
  return h.div.class("wishes").children(
    ButtonGroup(
      h,
      { label: t("pick.label") },
      wishes.map((wish) => {
        const [glyph, tone] = emblems[wish]
        return IconButton(h, {
          intent: "quiet",
          pressed: wish === model.wish,
          label: t(`${wish}.label`),
          icon: Icon(h, { glyph, tone, decorative: true, size: "lg" }),
          onPress: Message.Choose({ wish }),
        })
      }),
    ),
  )
}

function Recipient(h: H, model: Model, t: Translate) {
  return Form(h, {
    onEmit: () => Message.Done(),
    view: (form) =>
      form
        .root(h.form)
        .class("recipient")
        .children(
          TextField(h, {
            id: "recipient",
            ref: field,
            label: t("recipient.label"),
            placeholder: t("recipient.label"),
            hideLabel: true,
            autoComplete: "off",
            validation: "optional",
            value: model.name,
            onInput: (name) => Message.Rename({ name }),
          }),
          model.name &&
            IconButton(h, {
              label: t("clear.action"),
              icon: Icon(h, { glyph: close, decorative: true }),
              intent: "quiet",
              onPress: Message.Clear(),
            }),
          Button(h, {
            type: "submit",
            label: t("done.action"),
            icon: Icon(h, { glyph: check, decorative: true }),
          }),
        ),
  })
}

export const Hello = Html.component({
  name: "Hello",
  model: Model,
  message: Message,
}).make({
  init: () => ({
    tag: document.documentElement.lang || locale.default,
    wish: "sunshine",
    name: "",
    editing: false,
  }),
  update: {
    Switch: ($, { tag }) => $.evolve({ tag }),
    Choose: ($, { wish }) => $.evolve({ wish }),
    Edit: ($) => $.evolve({ editing: true }).run(focusName),
    Rename: ($, { name }) => $.evolve({ name }),
    Clear: ($) => $.evolve({ name: "" }).run(focusName),
    Done: ($) => $.evolve({ editing: false, name: $.model.name.trim() }).run(focusEdit),
  },
  view: (h, model) => {
    const { lang, dir } = createLocale(locale, model.tag)
    const { t } = dictionary(lang)
    return Screen(
      h,
      { lang, dir, id: "hello" },
      h.header.class("hello-nav").children(
        h.span
          .class("hello-brand")
          .children(
            Icon(h, { glyph: smile, tone: "pink", size: "inline", decorative: true }),
            "Hello",
          ),
        Inline(
          h,
          { gap: "sm", align: "center" },
          Select(h, {
            id: "language",
            label: t("language.label"),
            hideLabel: true,
            value: lang,
            options: languages,
            onChange: (tag) => Message.Switch({ tag }),
          }),
          Button(h, {
            label: t("edit.action"),
            icon: Icon(h, { glyph: pen, decorative: true }),
            onPress: Message.Edit(),
          }).ref(edit),
        ),
      ),
      h.div.class("hello-stage").children(Lettering(h, model, t)),
      h.footer
        .class("hello-dock")
        .children(model.editing ? Recipient(h, model, t) : Picker(h, model, t)),
    )
  },
})
