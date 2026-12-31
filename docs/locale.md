# Language and currency

A language controls wording, direction and number formatting. Each amount keeps its own currency. Switching from English to Arabic changes how a US dollar balance reads. Its value stays in dollars.

## Set the defaults

In a [new project](distribution.md), run `pnpm exec flick init --locale fr-CA --currency CAD`. The [Wallet example](../examples/starter/src/Starter.preview.ts) has [English, French and Arabic catalogs](../examples/starter/src/locales). Open it with `pnpm wallet` from this checkout.

For an existing app, set `locale` in `flick.config.json` and run `pnpm exec flick theme`. Commit the generated `flick.locale.ts` with your project. `flick theme --check` catches stale output.

```json
{
  "locale": {
    "default": "en-US",
    "supported": ["en-US", "fr", "fr-CA", "ar-EG"],
    "currency": "USD"
  }
}
```

Use distinct BCP 47 tags and include the default. With no locale settings, Flick uses `copy.locale` or `en-US`, supports that tag and defaults to USD. If both default tags are present, they must agree.

## Translate a screen

Import the generated settings from a view in `src`, or pass your own `LocaleSettings`. The runtime reads no project files. Use the resolved language and direction on your document or view.

```ts
import { createLocale, messages } from "@flick/core/locale"
import { locale } from "../flick.locale.js"

const en = {
  title: "Balance for {name}",
  "entries.one": "{count} entry",
  "entries.other": "{count} entries",
}
const fr = {
  title: "Solde de {name}",
  "entries.one": "{count} écriture",
  "entries.other": "{count} écritures",
}
const ar = {
  title: "رصيد {name}",
  "entries.one": "{count} قيد",
  "entries.two": "قيدان",
  "entries.few": "{count} قيود",
  "entries.other": "{count} قيد",
}

export function balance(requested?: string) {
  const local = createLocale(locale, requested)
  const { lang, dir } = local
  const { t, plural } = messages(en, { fr, ar }, lang)
  return {
    lang, dir,
    title: t("title", { name: "Noor" }),
    value: local.money(12500, { currency: "USD" }),
    count: plural("entries", 3),
  }
}
```

In a browser preview, pass `document.documentElement.lang` at initialization. Without a request, `createLocale` uses the project default. It tries the canonical tag, its base name, an explicit script and the language. A single regional match in the same script also works. For example, `ar` selects `ar-EG` above. Ambiguous or unsupported requests fall back to the project default. Malformed tags throw.

`direction(tag)` reads Intl text direction or checks the likely script. Override it explicitly with `createLocale(locale, requested, "rtl")` when the screen needs a different direction.

### Catalog rules

- The first argument declares the keys and supplies missing text. Use your project's default catalog here. For `fr-CA`, a matching regional entry wins, then a French entry, then the base.
- Keep values plain text. Pass them as text children or labels. `t` replaces simple `{name}` fields and isolates each value for mixed-direction text. Missing variables throw. Numeric values use local digits. Pass a string to preserve an identifier.
- `plural("entries", count)` uses the selected language's `Intl.PluralRules` and supplies `{count}`. Within each catalog it tries the chosen sibling, then `.other`. Declare `.other` in the base for every family. Add any of `.zero`, `.one`, `.two`, `.few` or `.many` where needed.
- Keep flat JSON files in a [checked catalog directory](copy.md). `flick check` compares placeholders on shared keys. Missing keys intentionally fall back. Translate and review whole plural families together when grammar differs.

Use `createLocale(locale, requested).number(value, options)` and `.date(value, options)` for other data. Set an explicit `timeZone` in date options for reproducible previews.

## Show an exact amount

Pass integer **minor units** as a safe JavaScript integer or a `bigint`. Flick rejects fractions and unsafe numbers. Read large minor units directly as a bigint or construct one from an integer string.

```ts
import { formatMoney } from "@flick/core/locale"

formatMoney(-15, { locale: "en-US", currency: "KWD", display: "code" })
formatMoney(900719925474099312n, { locale: "fr-CA", currency: "USD" })
```

| Minor units | Currency |       Digits | Machine value |
| ----------: | -------- | -----------: | ------------- |
|           0 | JPY      |            0 | `JPY 0`       |
|       12500 | USD      |            2 | `USD 125.00`  |
|         -15 | KWD      |            3 | `KWD -0.015`  |
|          15 | EUR      | 4 (explicit) | `EUR 0.0015`  |

The currency supplies the default precision through Intl. Use `digits` when the source specifies its own scale. This changes where the decimal point goes. Use `display: "code"` for mixed currencies. The default is `"symbol"`. The host's currency list determines which three-letter codes are available.

The [example Money component](../examples/ui/src/money.ts) uses the same formatter as `formatMoney(minor, options)`. The view emits isolated, tabular text inside a semantic `<data>` element. [Render JSON](rendering.md) reports the currency, precision, exact decimal and visible text.

For plain text in the selected locale, `createLocale(locale).money(12500)` uses the configured currency. Override it with `{ currency: "JPY" }` only for data already denominated in yen. Flick performs no exchange or cross-currency arithmetic.
