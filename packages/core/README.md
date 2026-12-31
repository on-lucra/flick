# @flick/core

Dependency-free locale, currency and token helpers.

```ts
import { createLocale } from "@flick/core/locale"
import { locale } from "./flick.locale.js"

const local = createLocale(locale, "fr-CA")
const price = local.money(428050, { currency: "CAD" })
```

Amounts use integer minor units. Pass a `bigint` beyond the safe integer range. The formatter preserves the currency.

Projects that configure a theme can generate CSS variables with `flick theme`. Import `@flick/core/theme` to compile a named scope directly.
