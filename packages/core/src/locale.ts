import { amount, currencyCode, type MoneyOptions } from "./currency.js"

export type { MoneyOptions }

export interface LocaleSettings {
  readonly default: string
  readonly supported: readonly string[]
  readonly currency: string
}

type Direction = "ltr" | "rtl"

export interface Locale {
  readonly lang: string
  readonly dir: Direction
  readonly currency: string
  number(value: number | bigint, options?: Intl.NumberFormatOptions): string
  date(value: Date | number, options?: Intl.DateTimeFormatOptions): string
  money(minor: number | bigint, options?: Partial<Omit<MoneyOptions, "locale">>): string
}

/** Respect the script, including explicit choices such as ar-Latn. */
export function direction(tag: string): Direction {
  const locale = new Intl.Locale(tag) as Intl.Locale & {
    getTextInfo?(): { direction: Direction }
    readonly textInfo?: { direction: Direction }
  }
  const info = locale.getTextInfo?.() ?? locale.textInfo
  if (info?.direction) return info.direction
  return /^(Adlm|Arab|Hebr|Mand|Nkoo|Rohg|Samr|Syrc|Thaa|Yezi)$/.test(
    locale.maximize().script ?? "",
  )
    ? "rtl"
    : "ltr"
}

function candidates(locale: Intl.Locale) {
  const tags = new Set([locale.toString(), locale.baseName])
  const { language, script } = locale
  if (script && language) tags.add(`${language}-${script}`)
  if (language && (!script || new Intl.Locale(language).maximize().script === script)) {
    tags.add(language)
  }
  return tags
}

// A request for "ar" can select "ar-KW" when it is the only Arabic variant.
// Never choose between two regions by list order or mix incompatible scripts.
function resolve(requested: Intl.Locale, supported: string[], fallback: string) {
  for (const tag of candidates(requested)) if (supported.includes(tag)) return tag
  const script = requested.maximize().script
  let match: string | undefined
  for (const tag of supported) {
    const locale = new Intl.Locale(tag)
    if (locale.language !== requested.language || locale.maximize().script !== script) continue
    if (match) return fallback
    match = tag
  }
  return match ?? fallback
}

/** Select a declared language without changing the project's currency. */
export function createLocale(
  settings: LocaleSettings,
  requested: string = settings.default,
  dir?: Direction,
): Locale {
  const fallback = new Intl.Locale(settings.default).toString()
  const supported = Intl.getCanonicalLocales(settings.supported)
  if (supported.length !== settings.supported.length || !supported.includes(fallback)) {
    throw new RangeError("Use unique supported locales and include the default locale.")
  }
  const lang = resolve(new Intl.Locale(requested), supported, fallback)
  const currency = currencyCode(settings.currency)
  return {
    lang,
    dir: dir ?? direction(lang),
    currency,
    number: (value, options) => new Intl.NumberFormat(lang, options).format(value),
    date: (value, options) => new Intl.DateTimeFormat(lang, options).format(value),
    money: (minor, options) =>
      formatMoney(minor, { ...options, locale: lang, currency: options?.currency ?? currency }),
  }
}

/** Format an exact amount in integer minor units, without converting currencies. */
export function formatMoney(minor: number | bigint, options: MoneyOptions): string {
  return amount(minor, options)
}

type PluralKey<Key extends string> = string extends Key
  ? string
  : Key extends `${infer Name}.other`
    ? Name
    : never

type Catalog<Key extends string> = Readonly<
  Partial<Record<Key | `${PluralKey<Key>}.${Intl.LDMLPluralRule}`, string>>
>
type Variables = Readonly<Record<string, string | number | bigint>>

/** A flat default catalog declares the keys. A plural family requires a `.other` sibling. */
export function messages<Key extends string>(
  base: Readonly<Record<Key, string>>,
  catalogs: Readonly<Record<string, Catalog<NoInfer<Key>>>>,
  locale: string,
) {
  const selected = new Intl.Locale(locale)
  const byTag = new Map<string, Catalog<string>>()
  for (const [name, catalog] of Object.entries(catalogs)) {
    const tag = new Intl.Locale(name).toString()
    if (byTag.has(tag)) throw new RangeError(`Duplicate message locale: ${tag}.`)
    byTag.set(tag, catalog)
  }
  const sources = [...candidates(selected)].map((tag) => byTag.get(tag))
  sources.push(base)
  let numbers: Intl.NumberFormat | undefined
  let rules: Intl.PluralRules | undefined

  function render(keys: readonly string[], vars?: Variables) {
    for (const source of sources) {
      if (!source) continue
      for (const key of keys) {
        if (!Object.hasOwn(source, key)) continue
        const text = source[key]
        if (typeof text !== "string") throw new TypeError(`Use plain text for message ${key}.`)
        return text.replace(/(?<!\{)\{\s*([\p{L}\p{N}_.-]+)\s*\}(?!\})/gu, (_, name: string) => {
          const value = vars && Object.hasOwn(vars, name) ? vars[name] : undefined
          if (value === undefined) throw new Error(`Missing {${name}} in message ${key}.`)
          const label =
            typeof value === "string"
              ? value
              : (numbers ??= new Intl.NumberFormat(selected)).format(value)
          // FSI and PDI keep names and formatted values isolated inside plain text.
          return `\u2068${label}\u2069`
        })
      }
    }
    throw new Error(`Missing message: ${keys[0]}.`)
  }

  return {
    t: (key: Key, vars?: Variables) => render([key], vars),
    plural(key: PluralKey<Key>, count: number, vars?: Variables) {
      const category = (rules ??= new Intl.PluralRules(selected)).select(count)
      return render([`${key}.${category}`, `${key}.other`], { ...vars, count })
    },
  }
}
