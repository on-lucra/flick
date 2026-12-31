import list from "postcss/lib/list"

const token = /^var\(\s*--[\w-]+\s*\)$/
const reference = /\bvar\(\s*--[\w-]+\s*\)/
const fixed = /\d(?:px|r?em|pt|pc|mm|cm|in|q|r?(?:ch|cap|ex|ic|lh))\b/i
const modifier =
  /^(?:normal|italic|oblique|small-caps|(?:ultra-|extra-|semi-)?(?:condensed|expanded))$/i

function namedSize(value: string) {
  return reference.test(value) && !fixed.test(value)
}

/** Split only at the top level. Slashes inside calc() belong to the size, not the line height. */
function shorthand(value: string) {
  const [head = "", ...fallbacks] = list.comma(value)
  if (!fallbacks.every((name) => token.test(name))) return false
  const [before = "", after] = list.split(head, ["/"], false)
  const parts = list.space(before)
  const stack = after === undefined ? parts.pop() : list.space(after).slice(1).join(" ")
  if (!stack || !token.test(stack) || !namedSize(parts.pop() ?? "")) return false
  return parts.every((piece) => modifier.test(piece) || token.test(piece))
}

export function rawType(prop: string, input: string) {
  if (!/^(?:font|font-size|font-weight|font-family)$/.test(prop)) return false
  const value = input.replace(/\/\*[^]*?\*\//g, " ").trim()
  if (/^(?:initial|inherit|unset|revert|revert-layer)$/i.test(value)) return false
  if (prop === "font-size") return !namedSize(value)
  if (prop === "font-weight") return !token.test(value)
  if (prop === "font-family") return !list.comma(value).every((name) => token.test(name))
  return !token.test(value) && !shorthand(value)
}
