/** Locale and denomination are independent, even when the display uses a symbol. */
export interface MoneyOptions {
  readonly locale: string
  readonly currency: string
  /** The number of decimal places encoded in the minor units. Defaults to Intl currency digits. */
  readonly digits?: number
  readonly display?: "symbol" | "code"
}

let currencies: Set<string> | undefined

export function currencyCode(value: string): string {
  if (typeof value !== "string" || !/^[a-z]{3}$/i.test(value)) {
    throw new RangeError("Use a three-letter currency code.")
  }
  const code = value.toUpperCase()
  if (typeof Intl.supportedValuesOf === "function") {
    currencies ??= new Set(Intl.supportedValuesOf("currency"))
    if (!currencies.has(code)) throw new RangeError(`Unsupported currency: ${value}.`)
  }
  return code
}

// Reuse ICU formatters across table rows. Keep only a small working set, initialized on demand.
interface Format {
  readonly number: Intl.NumberFormat
  readonly places: number
}
let formats: Map<string, Format> | undefined

function formatter(currency: string, { locale, digits, display = "symbol" }: MoneyOptions): Format {
  if (typeof locale !== "string") throw new RangeError("Supply a locale tag for money.")
  if (digits !== undefined && (!Number.isInteger(digits) || digits < 0 || digits > 100)) {
    throw new RangeError("Use an integer from 0 to 100 for currency digits.")
  }
  if (display !== "symbol" && display !== "code") {
    throw new RangeError('Use currency display "symbol" or "code".')
  }
  const key = `${locale}:${currency}:${display}:${digits ?? ""}`
  const cache = (formats ??= new Map())
  const cached = cache.get(key)
  if (cached) return cached
  const number = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: display,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  const places = digits ?? number.resolvedOptions().maximumFractionDigits
  if (places === undefined) throw new RangeError(`Missing currency digits for ${currency}.`)
  const result = { number, places }
  if (cache.size >= 16) cache.clear()
  cache.set(key, result)
  return result
}

// Some hosts coerce decimal strings to doubles. Even modern Intl can turn a
// 309-digit integer part into infinity. Format the two halves as bigints there.
let exactStrings: boolean | undefined

function exactParts(format: Intl.NumberFormat, whole: string, fraction: string) {
  // A leading 1 preserves zero padding. Drop that one localized digit by code point.
  const digits = format
    .formatToParts(BigInt("1" + fraction))
    .filter((part) => part.type === "integer")
    .map((part) => part.value)
    .join("")
    .replace(/^./u, "")
  const parts = format.formatToParts(whole === "-0" ? -0 : BigInt(whole))
  for (const part of parts) if (part.type === "fraction") part.value = digits
  return parts
}

/** The view and plain-text helper use exactly the same scale and localized representation. */
export function amount(minor: number | bigint, options: MoneyOptions): string
export function amount(
  minor: number | bigint,
  options: MoneyOptions,
  view: true,
): {
  currency: string
  decimal: string
  long: boolean
  parts: Intl.NumberFormatPart[]
}
export function amount(minor: number | bigint, options: MoneyOptions, view = false) {
  if (typeof minor !== "bigint" && !Number.isSafeInteger(minor)) {
    throw new RangeError("Use a safe integer or bigint for minor units.")
  }
  const currency = currencyCode(options.currency)
  const { number, places } = formatter(currency, options)
  const magnitude = String(minor < 0 ? -minor : minor).padStart(places + 1, "0")
  const point = magnitude.length - places
  const whole = (minor < 0 ? "-" : "") + magnitude.slice(0, point)
  const fraction = magnitude.slice(point)
  const decimal = fraction ? `${whole}.${fraction}` : whole
  const value = places ? (decimal as `${number}`) : minor === 0 ? 0 : minor
  exactStrings ??= number.format("9007199254740993") === number.format(9007199254740993n)
  const split = places && (point > 308 || !exactStrings)
  if (!view && !split) return number.format(value)
  const parts = split ? exactParts(number, whole, fraction) : number.formatToParts(value)
  return view
    ? { currency, decimal, long: point > 6, parts }
    : parts.map((part) => part.value).join("")
}
