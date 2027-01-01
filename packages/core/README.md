# @flick/core

Dependency-free helpers for locale, currency, validation and design tokens.

```ts
import { createLocale } from "@flick/core/locale"
import { locale } from "./flick.locale.js"

const local = createLocale(locale, "fr-CA")
const price = local.money(428050, { currency: "CAD" })
```

Amounts use integer minor units. Pass a `bigint` beyond the safe integer range. The formatter preserves the currency.

Projects that configure a theme can generate CSS variables with `flick theme`. Import `@flick/core/theme` to compile a named scope directly.

## Form validation

```ts
import { attachValidation } from "@flick/core/validation"

const detach = attachValidation(form)
```

Validate on blur or submit and clear errors on edit. Use `type="email"` or `type="tel"`. Supply `phone` for regional checks. Reference an empty live region with `aria-errormessage` for inline feedback.

Respect `event.defaultPrevented` in submit handlers. Call `detach()` when the form unmounts.
