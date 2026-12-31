# Guard

Run `flick check` from the app root. Add `--changed` for local edits or `--json` for diagnostic details. Use `--strict` to fail on warnings.

## Editor

Merge these entries into `.oxlintrc.json` and enable Oxlint in your editor.

```json
{
  "jsPlugins": [{ "name": "flick", "specifier": "@flick/dev/plugin" }],
  "rules": {
    "flick/error": "error",
    "flick/warning": "warn"
  }
}
```

Keep both rules active. They route findings from a single scan. The nearest `flick.config.json` selects source files and sets each rule's severity.

## Policy

Use `error`, `warning` or `off` for individual rules. For one intentional exception, give the exact project path and a reason.

```json
{
  "rules": { "copy-filler": "warning" },
  "exceptions": [
    {
      "rule": "copy-length",
      "file": "locales/en.json",
      "key": "billing.consent",
      "reason": "Required consent wording."
    }
  ]
}
```

## Coverage

The plugin follows Flick imports, aliases, simple constants and Effect HTML builders. It checks visible literals and leaves unresolved text to [render inspection](rendering.md). See [copy budgets](copy.md).

`flick check` runs the same plugin with an isolated Oxlint configuration. Other editor rules and ignore patterns do not change the project's source list.
