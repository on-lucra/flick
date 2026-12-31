import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { amount, type MoneyOptions } from "@flick/core/currency"
import { direction } from "@flick/core/locale"

export interface MoneyProps extends MoneyOptions {
  readonly minor: number | bigint
}

/** An exact amount, with localized text and a currency-qualified machine value. */
export function Money<M>(h: Html.H<M>, props: MoneyProps) {
  const { currency, decimal, long, parts } = amount(props.minor, props, true)
  const children: View.Input<M, never>[] = []
  let text = ""
  for (const part of parts) {
    if (part.type === "currency" && part.value.length > 1) {
      // Keep symbols such as US$ in their own order, even across an RTL line break.
      if (text) children.push(text)
      children.push(h.bdi.children(part.value))
      text = ""
    } else {
      text += part.value
      if ((long && part.type === "group") || (part.type === "literal" && /\s/u.test(part.value))) {
        children.push(text, h.wbr)
        text = ""
      }
    }
  }
  if (text) children.push(text)
  return h.data
    .class("fl-money")
    .attrs({ value: `${currency} ${decimal}`, lang: props.locale, dir: direction(props.locale) })
    .children(...children)
}
