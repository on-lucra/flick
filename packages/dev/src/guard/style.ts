import type { Diagnostic } from "../types.js"
import { rawType } from "./typography.js"

type StyleIssue = Pick<Diagnostic, "rule" | "severity" | "message" | "hint">

const rawColor: StyleIssue = {
  rule: "raw-color",
  severity: "error",
  message: "Hard-coded color.",
  hint: "Use a palette token such as var(--fl-accent).",
}
const rawTypography: StyleIssue = {
  rule: "raw-typography",
  severity: "error",
  message: "Hard-coded typography.",
  hint: "Use type tokens such as var(--fl-type-title), var(--fl-weight-label) and var(--fl-font).",
}
const rawSpacing: StyleIssue = {
  rule: "raw-spacing",
  severity: "error",
  message: "Hard-coded spacing.",
  hint: "Use a named space or var(--fl-space-md).",
}

// Match color values in declarations, never selectors, fragment URLs or strings.
const hexOrFunction =
  /#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})(?![\w-])|(?<![\w-])(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\(/i
const paint =
  /^(?:color|background(?:-image|-color)?|(?:border|outline|column-rule)(?:-.+)?|fill|stroke|(?:box|text)-shadow|(?:accent|caret|text-decoration|text-emphasis|scrollbar)-color)$/
const names = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan " +
    "darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue " +
    "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon " +
    "lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon " +
    "mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
)
const spacing =
  /^(?:(?:scroll-)?(?:margin|padding)(?:-(?:top|right|bottom|left|(?:block|inline)(?:-(?:start|end))?))?|(?:(?:row|column|grid|grid-row|grid-column)-)?gap|border-spacing)$/
const length = /(?<![\w.-])([+-]?(?:\d+\.?\d*|\.\d+))(?:px|r?em|cm|mm|q|in|pt|pc)(?![\w-])/gi
const ignored = /\/\*[^]*?\*\/|url\((?:\\.|[^\\)])*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi

export function designValue(
  property: string,
  input: string,
  component = false,
): StyleIssue | undefined {
  const prop = property.replace(/[A-Z]/g, (char) => "-" + char.toLowerCase())
  if (rawType(prop, input)) return rawTypography
  const value = input.replace(ignored, " ")
  if (paint.test(prop) || prop.startsWith("--") || prop === "tone") {
    if (hexOrFunction.test(value)) return rawColor
    if (paint.test(prop) || prop === "tone" || /color|palette/.test(prop)) {
      for (const token of value.toLowerCase().match(/[a-z_-]+/g) ?? []) {
        if (names.has(token)) return rawColor
      }
    }
  }
  if (spacing.test(prop) || /^--(?:.*-)?(?:space|gap|spacing)(?:-|$)/.test(prop)) {
    if (component && /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(value.trim())) return rawSpacing
    for (const match of value.matchAll(length)) if (Number(match[1]) !== 0) return rawSpacing
  }
}
