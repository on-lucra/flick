import list from "postcss/lib/list"

const size = /\bvar\(\s*--fl-type-(?:xs|sm|body|title|display|poster)\s*\)/
const weight = /\bvar\(\s*--fl-weight-(?:body|label|display)\s*\)/
const family = /^var\(\s*--fl-(?:font|display|mono)\s*\)$/
const fixed = /\d(?:px|r?em|pt|pc|mm|cm|in|q|r?(?:ch|cap|ex|ic|lh))\b/i
const modifier =
  /^(?:normal|italic|oblique|small-caps|(?:ultra-|extra-|semi-)?(?:condensed|expanded))$/i

function namedSize(value: string) {
  return size.test(value) && !fixed.test(value)
}

/** Split only at the top level. Slashes inside calc() belong to the size, not the line height. */
function shorthand(value: string) {
  const [head = "", ...fallbacks] = list.comma(value)
  if (!fallbacks.every((name) => family.test(name))) return false
  const [before = "", after] = list.split(head, ["/"], false)
  const parts = list.space(before)
  const stack = after === undefined ? parts.pop() : list.space(after).slice(1).join(" ")
  if (!stack || !family.test(stack) || !namedSize(parts.pop() ?? "")) return false
  return parts.every((piece) => modifier.test(piece) || weight.test(piece))
}

export function rawType(prop: string, input: string) {
  if (!/^(?:font|font-size|font-weight|font-family)$/.test(prop)) return false
  const value = input.replace(/\/\*[^]*?\*\//g, " ").trim()
  if (/^(?:initial|inherit|unset|revert|revert-layer)$/i.test(value)) return false
  if (prop === "font-size") return !namedSize(value)
  if (prop === "font-weight") return !weight.test(value)
  if (prop === "font-family") return !list.comma(value).every((name) => family.test(name))
  return !shorthand(value)
}
