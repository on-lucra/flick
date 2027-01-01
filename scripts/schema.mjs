import { paletteRoles, typographyRoles } from "../packages/core/dist/theme.js"
import { copyRoles, ruleIds } from "../packages/dev/dist/types.js"
import { defaultSources, defaultPreviews } from "../packages/dev/dist/config.js"
import { designRuleSchema } from "../packages/dev/dist/design-rules.js"
import { copyDefaults } from "../packages/dev/dist/copy.js"

const text = { type: "string", minLength: 1, pattern: "\\S" }
const array = (items) => ({ type: "array", items })
const strings = array(text)
const record = (properties, required = []) => ({
  type: "object",
  additionalProperties: false,
  ...(required.length ? { required } : {}),
  properties,
})
const each = (keys, schema) => Object.fromEntries(keys.map((key) => [key, schema(key)]))
const palette = record(
  each(paletteRoles, () => ({
    type: "string",
    pattern: "^#(?:[A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$",
  })),
)
const budgets = record(
  each(copyRoles, (role) =>
    record({
      words: { type: "integer", minimum: 1, default: copyDefaults[role].words },
      characters: { type: "integer", minimum: 1, default: copyDefaults[role].characters },
    }),
  ),
)
const pattern = {
  ...text,
  pattern: "^(?![!~/])(?!.*(?:^|/)(?:\\.\\.?|\\.git|node_modules)(?:/|$))[^:\\\\\\r\\n]+$",
}
const budgetRef = { $ref: "#/definitions/budgets" }
const paletteRef = { $ref: "#/definitions/palette" }
const typography = record(
  each(typographyRoles, (key) => {
    const weight = key.endsWith("Weight")
    return {
      type: "integer",
      minimum: weight ? 100 : 12,
      maximum: weight ? 900 : 256,
    }
  }),
)

const componentName = { ...text, pattern: "^[A-Z][a-zA-Z0-9]*$" }
const metadata = {
  from: text,
  purpose: text,
  example: text,
  keywords: strings,
  props: text,
  related: strings,
  preview: text,
  file: { ...pattern, description: "Source file owned by this project." },
  platforms: strings,
  constraints: strings,
}
const component = {
  dependencies: { replaces: ["file"] },
  ...record(
    {
      ...metadata,
      name: componentName,
      role: { ...componentName, description: "Semantic role, if different from the export name." },
      replaces: { ...componentName, description: "Name of the component this file wraps." },
      alternatives: {
        ...array(componentName),
        uniqueItems: true,
        description: "Disallowed names for competing components.",
      },
      classes: {
        ...array({ ...text, pattern: "^[a-zA-Z_][a-zA-Z0-9_-]*$" }),
        uniqueItems: true,
        description: "CSS class names without a leading dot.",
      },
    },
    ["name", "from"],
  ),
}
const icon = record({ ...metadata, name: { ...text, pattern: "^[a-zA-Z_$][a-zA-Z0-9_$]*$" } }, [
  "name",
  "from",
])

export const schema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  title: "Flick project",
  definitions: { palette, budgets, designRule: designRuleSchema },
  ...record({
    $schema: text,
    theme: record(
      {
        name: {
          type: "string",
          pattern: "^[a-z][a-z0-9-]{0,47}$",
          description: "Choose a unique value for data-flick-theme.",
        },
        light: paletteRef,
        dark: paletteRef,
        font: { ...text, maxLength: 256 },
        display: { ...text, maxLength: 256 },
        mono: { ...text, maxLength: 256 },
        controlShape: { enum: ["rounded", "pill"] },
        typography: {
          ...typography,
          description:
            "Sizes must increase from caption to label, body, title, display and poster.",
        },
        density: { enum: ["compact", "regular", "relaxed"] },
        radius: { type: "number", minimum: 0, maximum: 32 },
        motion: { enum: ["system", "reduced"] },
      },
      ["name"],
    ),
    locale: record({
      default: {
        ...text,
        default: "en-US",
        description: "Language of the app and default preview.",
      },
      supported: {
        ...strings,
        uniqueItems: true,
        minItems: 1,
        description: "Include your default language.",
      },
      currency: {
        type: "string",
        pattern: "^[A-Za-z]{3}$",
        default: "USD",
        description: "Default ISO currency code. This does not convert values.",
      },
    }),
    sources: {
      ...array(pattern),
      minItems: 1,
      default: defaultSources,
      description: "Project files to check. A list replaces the defaults.",
    },
    previews: {
      ...array(pattern),
      default: defaultPreviews,
      description: "Local sources that export named previews.",
    },
    design: record({
      guidance: { ...strings, uniqueItems: true },
      checks: array({ $ref: "#/definitions/designRule" }),
      patterns: array(
        record(
          {
            name: text,
            preview: text,
            file: { ...pattern, description: "Local implementation of this layout." },
            states: { ...strings, uniqueItems: true },
            components: { ...strings, uniqueItems: true },
            keywords: { ...strings, uniqueItems: true },
            guidance: { ...strings, uniqueItems: true },
            checks: array({ $ref: "#/definitions/designRule" }),
          },
          ["name", "preview"],
        ),
      ),
    }),
    allowStyles: {
      ...array(pattern),
      description: "Only files matching these patterns may use Unsafe.style.",
    },
    rules: record(each(ruleIds, () => ({ enum: ["error", "warning", "off"] }))),
    exceptions: array(
      record(
        {
          file: { ...pattern, description: "One exact relative path." },
          rule: { enum: ruleIds },
          reason: text,
          key: text,
        },
        ["file", "rule", "reason"],
      ),
    ),
    catalog: {
      ...text,
      pattern: "\\.json$",
      description: "Project JSON file or installed package export with components and icons.",
    },
    components: array(component),
    icons: array(icon),
    copy: record({
      locale: { ...text, description: "Older default language key. Prefer locale.default." },
      limits: budgetRef,
      locales: { type: "object", additionalProperties: budgetRef },
    }),
  }),
}
