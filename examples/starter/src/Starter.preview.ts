import "../../fonts/allo.css"
import "@flick/example-ui/styles.css"
import "../flick.theme.css"
import type { PreviewNavigation } from "@flick/dev"
import { globe, smile, spark } from "@flick/example-ui/icons"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Case } from "effect/ui/testing"
import {
  ActionBar,
  Badge,
  Button,
  Card,
  Container,
  Divider,
  Facts,
  Icon,
  Identity,
  Metric,
  Money,
  PageHeader,
  RadioGroup,
  Screen,
  Select,
  Stack,
} from "@flick/example-ui"
import { chevronDown, close, flower } from "@flick/example-ui/icons"
import { createLocale, messages } from "@flick/core/locale"
import { locale } from "../flick.locale.js"
import en from "./locales/en.json"
import fr from "./locales/fr.json"
import ar from "./locales/ar.json"

const primary = new Intl.Locale(locale.default).language
const base: typeof en = primary === "fr" ? fr : primary === "ar" ? ar : en

// Separate accounts in minor units. Switching accounts never converts a balance.
const codes = [...new Set([locale.currency, "USD", "JPY", "KWD"])]
const accounts = codes.map((currency, i) => ({
  currency,
  available: [428050, 87250, 621375, 93000][i] ?? 0,
  received: [510000, 99750, 684700, 106500][i] ?? 0,
}))

const languages: { value: string; label: string }[] = locale.supported.map((tag) => {
  const language = new Intl.Locale(tag).language
  const grouped = locale.supported.some(
    (other) => other !== tag && new Intl.Locale(other).language === language,
  )
  const names = new Intl.DisplayNames([tag], { type: "language" })
  return { value: tag, label: names.of(grouped ? tag : language) ?? tag }
})

const Message = UiSchema.TaggedEnum({
  Language: { tag: Schema.String },
  Account: { code: Schema.String },
  Toggle: {},
})

const Wallet = Html.component({
  name: "Starter",
  model: Schema.Struct({
    tag: Schema.String,
    code: Schema.String,
    expanded: Schema.Boolean,
    precision: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({
    tag: document.documentElement.lang || locale.default,
    code: locale.currency,
    expanded: false,
    precision: false,
  }),
  update: {
    Language: ($, { tag }) => $.evolve({ tag }),
    Account: ($, { code }) => $.evolve({ code }),
    Toggle: ($) => $.evolve({ expanded: !$.model.expanded }),
  },
  view: (h, model) => {
    const { lang, dir, date } = createLocale(locale, model.tag)
    const { t, plural } = messages(base, { en, fr, ar }, lang)
    const account = accounts.find((item) => item.currency === model.code) ?? accounts[0]
    if (!account) throw new Error("Add an account.")
    const value = (minor: number | bigint, currency: string = account.currency) =>
      Money(h, { locale: lang, minor, currency, display: "code" })
    const entries = model.precision
      ? [
          { label: t("balance.label"), value: value(9007199254740993n, "USD") },
          { label: t("refund.label"), value: value(0, "JPY") },
          { label: t("adjustment.label"), value: value(-15, "KWD") },
          { label: t("deposit.label"), value: value(124052, "EUR") },
        ]
      : [
          { label: t("incoming.label"), value: value(account.received) },
          { label: t("outgoing.label"), value: value(account.available - account.received) },
          {
            label: t("updated.label"),
            value: date(Date.UTC(2026, 8, 22), { dateStyle: "medium", timeZone: "UTC" }),
          },
        ]
    return Screen(
      h,
      { placement: "center", padding: "lg", lang, dir },
      Container(
        h,
        { size: "sm", gap: "lg" },
        PageHeader(h, {
          title: t(model.precision ? "precision.heading" : "heading"),
          actions: Select(h, {
            id: "language",
            label: t("language.label"),
            hideLabel: true,
            value: lang,
            options: languages,
            onChange: (tag) => Message.Language({ tag }),
          }),
        }),
        Card(
          h,
          {
            id: "accounts",
            header: Identity(h, {
              title: "Atlas Studio",
              detail: t("account.label", { ending: "2914" }),
              leading: Icon(h, { glyph: flower, tone: "pink", size: "xl", decorative: true }),
              trailing: Badge(h, { text: t("badge"), tone: "positive" }),
            }),
            ...(!model.precision
              ? {
                  footer: ActionBar(h, {
                    status: plural("activity", 2),
                    primary: Button(h, {
                      label: t(model.expanded ? "action.close" : "action.details"),
                      icon: Icon(h, {
                        glyph: model.expanded ? close : chevronDown,
                        decorative: true,
                      }),
                      onPress: Message.Toggle(),
                    }),
                  }),
                }
              : {}),
          },
          model.precision
            ? Facts(h, { items: entries })
            : Stack(
                h,
                { gap: "lg" },
                RadioGroup(h, {
                  id: "account",
                  label: t("currency.label"),
                  hideLabel: true,
                  presentation: "segmented",
                  value: account.currency,
                  options: codes.map((code) => ({ value: code, label: code })),
                  onChange: (code) => Message.Account({ code }),
                }),
                Metric(h, { label: t("available.label"), value: value(account.available) }),
                model.expanded && Divider(h),
                model.expanded && Facts(h, { items: entries }),
              ),
        ),
      ),
    )
  },
})

export const previews = Case.make(Wallet, {
  default: {},
  french: { messages: [Message.Language({ tag: "fr-FR" }), Message.Toggle()] },
  arabic: { messages: [Message.Language({ tag: "ar-KW" }), Message.Toggle()] },
  precision: { model: { tag: "en-US", code: "USD", expanded: true, precision: true } },
})
export const ready = {
  default: "#accounts",
  french: "#accounts",
  arabic: "#accounts",
  precision: "#accounts",
}

export const navigation = {
  default: { label: "Accounts", glyph: flower, tone: "pink" },
  french: { glyph: globe, tone: "blue" },
  arabic: { glyph: smile, tone: "green" },
  precision: { label: "Precision", glyph: spark, tone: "violet" },
} satisfies PreviewNavigation<typeof previews>
