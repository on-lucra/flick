import { defaultTheme } from "../packages/ui/dist/theme.js"
import { copyRoles, ruleIds } from "../packages/dev/dist/types.js"
import { defaultSources, defaultPreviews } from "../packages/dev/dist/config.js"
import { catalog } from "../packages/dev/dist/registry.js"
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
  each(Object.keys(defaultTheme.light), () => ({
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
  each(Object.keys(defaultTheme.typography), (key) => {
    const weight = key.endsWith("Weight")
    return {
      type: "integer",
      minimum: weight ? 100 : 12,
      maximum: weight ? 900 : 256,
      default: defaultTheme.typography[key],
    }
  }),
)

export const schema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  title: "Flick project",
  definitions: { palette, budgets },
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
        mono: { ...text, maxLength: 256, default: defaultTheme.mono },
        controlShape: { enum: ["rounded", "pill"], default: defaultTheme.controlShape },
        typography: {
          ...typography,
          description:
            "Sizes must increase from caption to label, body, title, display and poster.",
        },
        density: { enum: ["compact", "regular", "relaxed"], default: defaultTheme.density },
        radius: { type: "number", minimum: 0, maximum: 32, default: defaultTheme.radius },
        motion: { enum: ["system", "reduced"], default: defaultTheme.motion },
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
      description: "Local sources that export named Effect cases.",
    },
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
    components: array({
      dependencies: { replaces: ["file"], file: ["replaces"] },
      ...record(
        {
          name: text,
          from: text,
          purpose: text,
          example: text,
          keywords: strings,
          props: text,
          related: strings,
          preview: text,
          replaces: {
            enum: catalog.map((item) => item.name).filter((name) => name !== "Unsafe"),
            description: "Use this local component for the selected role.",
          },
          file: { ...pattern, description: "Local source that owns the component." },
          platforms: strings,
          constraints: strings,
        },
        ["name", "from", "purpose", "example", "keywords"],
      ),
    }),
    copy: record({
      locale: { ...text, description: "Older default language key. Prefer locale.default." },
      limits: budgetRef,
      locales: { type: "object", additionalProperties: budgetRef },
    }),
  }),
}
