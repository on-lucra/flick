type Axis = "x" | "y"
type Bounds = { min: number; max?: number } | { min?: number; max: number }

/** A selector is checked independently in every visible group. Sizes and gaps use CSS pixels. Font sizes use rem. */
export type DesignRule = {
  within?: string
  selector: string
  hint?: string
} & (
  | { kind: "align"; axis?: Axis; ink?: boolean; tolerance?: number }
  | ({ kind: "gap"; axis?: Axis } & Bounds)
  | ({ kind: "size"; axis: Axis } & Bounds)
  | ({ kind: "font-size" } & Bounds)
  | { kind: "require" }
  | { kind: "avoid" }
)

export const designRuleIds = [
  "design-align",
  "design-gap",
  "design-size",
  "design-font-size",
  "design-require",
  "design-avoid",
] as const

const text = { type: "string", minLength: 1, pattern: "\\S" }
const pixels = { type: "number", minimum: 0 }
const axis = { enum: ["x", "y"] }
const bounds = { min: pixels, max: pixels }
const fields = {
  align: {
    axis: { ...axis, default: "y" },
    ink: { type: "boolean" },
    tolerance: { ...pixels, default: 2 },
  },
  gap: { axis: { ...axis, default: "y" }, ...bounds },
  size: { axis, ...bounds },
  "font-size": bounds,
  require: {},
  avoid: {},
}

export const designRuleSchema = {
  oneOf: Object.entries(fields).map(([kind, extra]) => ({
    type: "object",
    additionalProperties: false,
    required: kind === "size" ? ["kind", "selector", "axis"] : ["kind", "selector"],
    properties: { kind: { const: kind }, within: text, selector: text, hint: text, ...extra },
    ...(kind === "gap" || kind === "size" || kind === "font-size"
      ? { anyOf: [{ required: ["min"] }, { required: ["max"] }] }
      : {}),
  })),
}

export function validateDesignRules(value: unknown, path: string): DesignRule[] {
  if (!Array.isArray(value)) throw new Error(path + " must be an array.")
  return value.map((item: unknown, index) => {
    const at = path + "[" + index + "]"
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new Error(at + " must be an object.")
    const rule = item as Record<string, unknown>
    const schema = designRuleSchema.oneOf.find((s) => s.properties.kind.const === rule.kind)
    if (!schema)
      throw new Error(at + ".kind must be align, gap, size, font-size, require or avoid.")
    for (const key of schema.required) {
      if (!Object.hasOwn(rule, key)) throw new Error("Missing " + at + "." + key + ".")
    }
    for (const [key, v] of Object.entries(rule)) {
      const field = at + "." + key
      if (!Object.hasOwn(schema.properties, key)) throw new Error("Unknown key " + field + ".")
      if (key === "selector" || key === "within" || key === "hint") {
        if (typeof v !== "string" || !v.trim() || /[\p{Cc}\p{Bidi_Control}]/u.test(v))
          throw new Error(field + " needs nonempty text without control characters.")
      } else if (key === "axis" && v !== "x" && v !== "y") {
        throw new Error(field + " must be x or y.")
      } else if (key === "ink" && typeof v !== "boolean") {
        throw new Error(field + " must be true or false.")
      } else if (key === "min" || key === "max" || key === "tolerance") {
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0)
          throw new Error(field + " must be a nonnegative number.")
      }
    }
    if (schema.anyOf && rule.min === undefined && rule.max === undefined)
      throw new Error(at + " needs min or max.")
    if (typeof rule.min === "number" && typeof rule.max === "number" && rule.min > rule.max)
      throw new Error(at + ".min cannot exceed max.")
    return item as DesignRule
  })
}
